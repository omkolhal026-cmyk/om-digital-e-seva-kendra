import { useEffect, useRef } from 'react';

export interface LiveSyncEventPayload {
  entity: string;
  action: string;
  ts: number;
  actorId?: string;
  [key: string]: any;
}

export const LIVE_SYNC_EVENT_NAME = 'eseva:data-changed';

// Module-level singleton EventSource manager so the entire app shares ONE SSE stream
let activeEventSource: EventSource | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let reconnectAttempts = 0;
let hasConnectedOnce = false;
let isManagerEnabled = false;
let activeToken: string | null = null;

function dispatchDataChanged(payload: LiveSyncEventPayload) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<LiveSyncEventPayload>(LIVE_SYNC_EVENT_NAME, { detail: payload }));
}

function clearReconnectTimer() {
  if (reconnectTimer !== null) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
}

function closeActiveStream() {
  clearReconnectTimer();
  if (activeEventSource) {
    try {
      activeEventSource.close();
    } catch {
      // ignore close errors
    }
    activeEventSource = null;
  }
}

function scheduleReconnect() {
  clearReconnectTimer();
  if (!isManagerEnabled) return;
  const token = sessionStorage.getItem('om_eseva_token');
  if (!token) return;

  // Exponential backoff: 1s, 2s, 4s, 8s, capped at 15s (plus light jitter)
  const baseDelay = Math.min(1000 * Math.pow(2, reconnectAttempts), 15000);
  const jitter = Math.floor(Math.random() * 400);
  reconnectAttempts = Math.min(reconnectAttempts + 1, 6);

  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    if (isManagerEnabled) {
      connectStream();
    }
  }, baseDelay + jitter);
}

function connectStream() {
  if (typeof window === 'undefined' || typeof EventSource === 'undefined') return;
  if (!isManagerEnabled) return;

  const token = sessionStorage.getItem('om_eseva_token');
  if (!token) {
    closeActiveStream();
    return;
  }

  // Avoid duplicate connections if already open/connecting with the same token
  if (
    activeEventSource &&
    activeToken === token &&
    activeEventSource.readyState !== EventSource.CLOSED
  ) {
    return;
  }

  closeActiveStream();
  activeToken = token;

  try {
    const url = `/api/events?token=${encodeURIComponent(token)}`;
    const es = new EventSource(url);
    activeEventSource = es;

    es.addEventListener('ready', () => {
      const wasReconnect = hasConnectedOnce && reconnectAttempts > 0;
      hasConnectedOnce = true;
      reconnectAttempts = 0;
      // After recovering from a dropped connection, silently refresh active views so nothing was missed
      if (wasReconnect) {
        dispatchDataChanged({ entity: '*', action: 'reconnect', ts: Date.now() });
      }
    });

    es.onopen = () => {
      const wasReconnect = hasConnectedOnce && reconnectAttempts > 0;
      hasConnectedOnce = true;
      reconnectAttempts = 0;
      if (wasReconnect) {
        dispatchDataChanged({ entity: '*', action: 'reconnect', ts: Date.now() });
      }
    };

    es.addEventListener('change', (ev: MessageEvent) => {
      try {
        const parsed = JSON.parse(ev.data) as LiveSyncEventPayload;
        if (parsed && typeof parsed.entity === 'string') {
          dispatchDataChanged(parsed);
        }
      } catch {
        // ignore malformed event payload
      }
    });

    es.onerror = () => {
      // Close the failing EventSource and manage reconnect with clean exponential backoff
      if (activeEventSource === es) {
        try {
          es.close();
        } catch {
          // ignore
        }
        activeEventSource = null;
      }
      if (isManagerEnabled && sessionStorage.getItem('om_eseva_token')) {
        scheduleReconnect();
      }
    };
  } catch {
    scheduleReconnect();
  }
}

/**
 * Call once at the top-level authenticated shell (App.tsx).
 * Maintains a single live SSE connection while the user is signed in and cleanly closes it on logout.
 */
export function useLiveSyncConnection(isAuthenticated: boolean) {
  useEffect(() => {
    if (!isAuthenticated) {
      isManagerEnabled = false;
      hasConnectedOnce = false;
      reconnectAttempts = 0;
      activeToken = null;
      closeActiveStream();
      return;
    }

    isManagerEnabled = true;
    connectStream();

    const handleOnline = () => {
      if (isManagerEnabled) {
        reconnectAttempts = 0;
        connectStream();
        dispatchDataChanged({ entity: '*', action: 'online', ts: Date.now() });
      }
    };

    const handleVisibilityOrFocus = () => {
      if (!isManagerEnabled) return;
      if (document.visibilityState === 'visible') {
        if (!activeEventSource || activeEventSource.readyState === EventSource.CLOSED) {
          reconnectAttempts = 0;
          connectStream();
        }
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      isManagerEnabled = false;
      activeToken = null;
      closeActiveStream();
    };
  }, [isAuthenticated]);
}

/**
 * Subscribe a module or hook to instant real-time updates for one or more entity names.
 * - Coalesces rapid bursts via debounceMs (default 250ms).
 * - Prevents overlapping refreshes with an in-flight guard + pending rerun queue.
 * - Silently re-syncs when the browser tab regains visibility or focus (throttled to avoid chatter).
 */
export function useLiveSync(
  entities: string[],
  onRefresh: () => void | Promise<void>,
  debounceMs: number = 250,
  enabled: boolean = true
) {
  const onRefreshRef = useRef(onRefresh);
  onRefreshRef.current = onRefresh;

  const entitiesKey = entities.join('|');
  const entitiesRef = useRef<Set<string>>(new Set(entities));
  entitiesRef.current = new Set(entities);

  const inFlightRef = useRef(false);
  const queuedRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastFocusSyncRef = useRef<number>(Date.now());
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!enabled || entitiesRef.current.size === 0) return;

    const runRefresh = async () => {
      if (!mountedRef.current) return;
      if (inFlightRef.current) {
        queuedRef.current = true;
        return;
      }

      inFlightRef.current = true;
      queuedRef.current = false;
      try {
        await Promise.resolve(onRefreshRef.current());
      } catch {
        // Background sync must stay completely silent (never crash or toast on transient network hiccups)
      } finally {
        inFlightRef.current = false;
        if (queuedRef.current && mountedRef.current) {
          queuedRef.current = false;
          scheduleRefresh();
        }
      }
    };

    const scheduleRefresh = () => {
      if (!mountedRef.current) return;
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
      }
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        void runRefresh();
      }, debounceMs);
    };

    const handleDataChanged = (ev: Event) => {
      const customEv = ev as CustomEvent<LiveSyncEventPayload>;
      const entity = customEv?.detail?.entity;
      if (!entity) return;
      if (entity === '*' || entitiesRef.current.has('*') || entitiesRef.current.has(entity)) {
        scheduleRefresh();
      }
    };

    const handleWindowFocusOrVisible = () => {
      if (document.visibilityState !== 'visible') return;
      const now = Date.now();
      // Throttle focus/visibility refreshes to at most once every 3 seconds per subscriber
      if (now - lastFocusSyncRef.current < 3000) return;
      lastFocusSyncRef.current = now;
      scheduleRefresh();
    };

    window.addEventListener(LIVE_SYNC_EVENT_NAME, handleDataChanged);
    window.addEventListener('focus', handleWindowFocusOrVisible);
    document.addEventListener('visibilitychange', handleWindowFocusOrVisible);

    return () => {
      window.removeEventListener(LIVE_SYNC_EVENT_NAME, handleDataChanged);
      window.removeEventListener('focus', handleWindowFocusOrVisible);
      document.removeEventListener('visibilitychange', handleWindowFocusOrVisible);
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [entitiesKey, debounceMs, enabled]);
}
