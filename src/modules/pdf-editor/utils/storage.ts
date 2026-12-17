import type {
  FormHistoryRecord,
  PdfField,
  PdfProject,
  ProjectBackupBundle,
  SerializedFormHistoryRecord,
  SerializedPdfProject,
} from '../types';

export const DB_NAME = 'sevaform_pdf_db';
export const DB_VERSION = 3;
export const PROJECTS_STORE = 'projects';
export const HISTORY_STORE = 'formHistory';

let dbPromise: Promise<IDBDatabase> | null = null;

// ==========================================
// Environment & Origin Detection
// ==========================================

export interface StorageEnvironmentInfo {
  origin: string;
  isPreview: boolean;
  isEmbedded: boolean;
  reason: string;
}

export function getStorageEnvironmentInfo(): StorageEnvironmentInfo {
  if (typeof window === 'undefined') {
    return { origin: '', isPreview: false, isEmbedded: false, reason: '' };
  }
  const origin = window.location?.origin || '';
  const host = (window.location?.hostname || '').toLowerCase();
  let isEmbedded = false;
  try {
    isEmbedded = window.self !== window.top;
  } catch {
    isEmbedded = true;
  }

  const isPreviewHost =
    host.startsWith('ais-dev-') ||
    host.startsWith('ais-pre-') ||
    host.endsWith('.run.app') ||
    host === 'localhost' ||
    host === '127.0.0.1';

  const isPreview = isPreviewHost || isEmbedded;
  const reason = isPreviewHost
    ? 'Temporary preview URL detected'
    : isEmbedded
    ? 'Embedded preview frame detected'
    : 'Production origin';

  return { origin, isPreview, isEmbedded, reason };
}

export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
      return await navigator.storage.persist();
    }
  } catch {
    // Non-fatal: not all browsers allow persist()
  }
  return false;
}

// ==========================================
// Auth & Backend API Helpers
// ==========================================

const DELETED_PROJECTS_KEY = 'sevaform_deleted_project_ids';
const DELETED_HISTORY_KEY = 'sevaform_deleted_history_ids';
const SYNCED_PROJECTS_KEY = 'sevaform_synced_project_ids';
const SYNCED_HISTORY_KEY = 'sevaform_synced_history_ids';

const inFlightDeletedProjectIds = new Set<string>();
const inFlightDeletedHistoryIds = new Set<string>();

function readIdSet(storageKey: string): Set<string> {
  try {
    if (typeof localStorage === 'undefined') return new Set();
    const raw = localStorage.getItem(storageKey);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map((x) => String(x))) : new Set();
  } catch {
    return new Set();
  }
}

function writeIdSet(storageKey: string, ids: Set<string>): void {
  try {
    if (typeof localStorage === 'undefined') return;
    // Keep most recent 500 IDs so storage stays bounded
    const arr = Array.from(ids).slice(-500);
    localStorage.setItem(storageKey, JSON.stringify(arr));
  } catch {
    // ignore storage quota errors
  }
}

function addIdToSet(storageKey: string, id: string): void {
  const set = readIdSet(storageKey);
  set.add(id);
  writeIdSet(storageKey, set);
}

function removeIdFromSet(storageKey: string, id: string): void {
  const set = readIdSet(storageKey);
  if (set.delete(id)) {
    writeIdSet(storageKey, set);
  }
}

function getAuthHeaders(): Record<string, string> {
  try {
    const token = sessionStorage.getItem('om_eseva_token') || '';
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

function hasAuthToken(): boolean {
  try {
    return Boolean(sessionStorage.getItem('om_eseva_token'));
  } catch {
    return false;
  }
}

async function apiFetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const headers: Record<string, string> = {
    ...getAuthHeaders(),
    ...((init?.headers as Record<string, string>) || {}),
  };
  if (init?.body !== undefined && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(url, { ...init, headers, cache: 'no-store' });
  if (!res.ok) {
    let errMsg = `HTTP ${res.status}`;
    try {
      const data = await res.json();
      if (data?.error) errMsg = String(data.error);
    } catch {
      // ignore parse error
    }
    const err: any = new Error(errMsg);
    err.status = res.status;
    throw err;
  }
  return (await res.json()) as T;
}

async function apiDeleteWithFallback(baseUrl: string): Promise<void> {
  try {
    await apiFetchJson(baseUrl, { method: 'DELETE' });
  } catch (err: any) {
    const status = Number(err?.status || 0);
    // Fall back to POST .../delete if proxy/firewall blocks HTTP DELETE (405 or network error)
    if (status === 405 || status === 0) {
      await apiFetchJson(`${baseUrl}/delete`, { method: 'POST', body: '{}' });
      return;
    }
    throw err;
  }
}

// ==========================================
// Binary Normalization & Base64 Helpers
// ==========================================

export function cloneToUint8Array(input: ArrayBuffer | Uint8Array): Uint8Array {
  const src = input instanceof Uint8Array ? input : new Uint8Array(input);
  const copy = new Uint8Array(src.byteLength);
  copy.set(src);
  return copy;
}

/**
 * Safely normalizes binary PDF data read back from IndexedDB into a fresh Uint8Array.
 * Handles Uint8Array, ArrayBuffer, ArrayBufferView, Blob, number[], or legacy
 * plain numeric-key objects produced by structured-cloning quirks.
 */
export async function normalizeBinaryToUint8Array(raw: unknown): Promise<Uint8Array> {
  if (!raw) return new Uint8Array(0);

  if (raw instanceof Uint8Array) {
    return cloneToUint8Array(raw);
  }
  if (raw instanceof ArrayBuffer) {
    return cloneToUint8Array(raw);
  }
  if (typeof Blob !== 'undefined' && raw instanceof Blob) {
    const buf = await raw.arrayBuffer();
    return cloneToUint8Array(buf);
  }
  if (ArrayBuffer.isView(raw)) {
    const view = new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength);
    return cloneToUint8Array(view);
  }
  if (Array.isArray(raw)) {
    return new Uint8Array(raw);
  }
  if (typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    const keys = Object.keys(obj);
    if (keys.length > 0 && keys.every((k) => /^\d+$/.test(k))) {
      const len = keys.length;
      const out = new Uint8Array(len);
      for (let i = 0; i < len; i++) {
        out[i] = Number(obj[String(i)] || 0);
      }
      return out;
    }
  }
  return new Uint8Array(0);
}

export function uint8ArrayToBase64(bytes: ArrayBuffer | Uint8Array): string {
  const src = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < src.length; i += chunkSize) {
    const chunk = src.subarray(i, Math.min(i + chunkSize, src.length));
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

// ==========================================
// Shared IndexedDB Initializer (Non-Destructive)
// ==========================================

function openDb(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('IndexedDB is not available in this browser'));
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    let request: IDBOpenDBRequest;
    try {
      request = indexedDB.open(DB_NAME, DB_VERSION);
    } catch (err) {
      dbPromise = null;
      reject(err);
      return;
    }

    request.onupgradeneeded = () => {
      const db = request.result;
      const tx = request.transaction;

      if (!db.objectStoreNames.contains(PROJECTS_STORE)) {
        const projStore = db.createObjectStore(PROJECTS_STORE, { keyPath: 'id' });
        projStore.createIndex('by_updatedAt', 'updatedAt', { unique: false });
      } else if (tx) {
        const projStore = tx.objectStore(PROJECTS_STORE);
        if (!projStore.indexNames.contains('by_updatedAt')) {
          projStore.createIndex('by_updatedAt', 'updatedAt', { unique: false });
        }
      }

      if (!db.objectStoreNames.contains(HISTORY_STORE)) {
        const histStore = db.createObjectStore(HISTORY_STORE, { keyPath: 'id' });
        histStore.createIndex('by_dateKey', 'dateKey', { unique: false });
        histStore.createIndex('by_createdAt', 'createdAt', { unique: false });
      } else if (tx) {
        const histStore = tx.objectStore(HISTORY_STORE);
        if (!histStore.indexNames.contains('by_dateKey')) {
          histStore.createIndex('by_dateKey', 'dateKey', { unique: false });
        }
        if (!histStore.indexNames.contains('by_createdAt')) {
          histStore.createIndex('by_createdAt', 'createdAt', { unique: false });
        }
      }
    };

    request.onblocked = () => {
      console.warn('[SevaForm PDF IDB] Database open blocked by another tab');
    };

    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      db.onclose = () => {
        dbPromise = null;
      };
      resolve(db);
    };

    request.onerror = () => {
      dbPromise = null;
      reject(request.error || new Error('Failed to open SevaForm PDF IndexedDB'));
    };
  });

  return dbPromise;
}

// ==========================================
// Date & Metadata Helpers
// ==========================================

export function normalizeHistoryDateKey(raw: unknown, fallbackTimestamp?: number): string {
  const s = String(raw || '').trim();
  const ymd = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (ymd) return `${ymd[1]}-${ymd[2]}-${ymd[3]}`;
  const dmy = s.match(/^(\d{2})[\/\-](\d{2})[\/\-](\d{4})$/);
  if (dmy) return `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
  return getLocalDateKey(new Date(fallbackTimestamp || Date.now()));
}

export function getLocalDateKey(date: Date = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    // Fallback to browser local date
  }
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getRelativeDateKey(daysOffset: number): string {
  const baseMs = Date.now() + daysOffset * 24 * 60 * 60 * 1000;
  return getLocalDateKey(new Date(baseMs));
}

export function formatDateKeyDDMMYYYY(dateKey: string): string {
  const parts = dateKey.split('-');
  if (parts.length !== 3) return dateKey;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function formatTimeShort(timestamp: number): string {
  try {
    return new Date(timestamp).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function generateUid(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function extractCustomerMetadata(
  fields: PdfField[],
  projectName: string,
  fileName: string
): { customerSummary: string; searchableText: string } {
  const customerTexts = fields
    .filter((f) => f.type === 'text' && f.role === 'customer' && (f.text || '').trim().length > 0)
    .map((f) => ({
      label: (f.label || '').trim(),
      value: (f.text || '').replace(/\s+/g, ' ').trim(),
    }));

  const allTexts = fields
    .filter((f) => f.type === 'text' && (f.text || '').trim().length > 0)
    .map((f) => `${f.label || ''} ${(f.text || '').replace(/\s+/g, ' ').trim()}`);

  const summaryParts = customerTexts.slice(0, 3).map((item) => item.value);
  const customerSummary =
    summaryParts.length > 0
      ? summaryParts.join(' · ')
      : projectName || fileName.replace(/\.pdf$/i, '') || 'Filled Form';

  const searchableText = [projectName, fileName, customerSummary, ...allTexts]
    .join(' ')
    .toLowerCase();

  return { customerSummary, searchableText };
}

// ==========================================
// Low-Level IndexedDB Helpers (tx.oncomplete)
// ==========================================

async function idbListProjects(): Promise<PdfProject[]> {
  const db = await openDb();
  const rawItems = await new Promise<any[]>((resolve, reject) => {
    const tx = db.transaction(PROJECTS_STORE, 'readonly');
    const store = tx.objectStore(PROJECTS_STORE);
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result as any[]) || []);
    req.onerror = () => reject(req.error || new Error('Failed to read local projects'));
    tx.onerror = () => reject(tx.error || new Error('Failed to read local projects'));
  });

  const normalized: PdfProject[] = [];
  for (const item of rawItems) {
    if (!item || !item.id) continue;
    const pdfBytes = await normalizeBinaryToUint8Array(item.pdfBytes);
    normalized.push({
      id: String(item.id),
      name: String(item.name || 'Untitled Project'),
      description: item.description ? String(item.description) : '',
      fileName: String(item.fileName || 'form.pdf'),
      pdfBytes,
      fields: Array.isArray(item.fields) ? item.fields : [],
      pageCount: Math.max(1, Number(item.pageCount || 1)),
      thumbnailDataUrl: item.thumbnailDataUrl ? String(item.thumbnailDataUrl) : undefined,
      createdAt: Number(item.createdAt || Date.now()),
      updatedAt: Number(item.updatedAt || Date.now()),
    });
  }
  normalized.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  return normalized;
}

async function idbGetProject(id: string): Promise<PdfProject | null> {
  const db = await openDb();
  const item = await new Promise<any>((resolve, reject) => {
    const tx = db.transaction(PROJECTS_STORE, 'readonly');
    const store = tx.objectStore(PROJECTS_STORE);
    const req = store.get(id);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error || new Error('Failed to read project from IndexedDB'));
    tx.onerror = () => reject(tx.error || new Error('Failed to read project from IndexedDB'));
  });
  if (!item || !item.id) return null;
  const pdfBytes = await normalizeBinaryToUint8Array(item.pdfBytes);
  return {
    id: String(item.id),
    name: String(item.name || 'Untitled Project'),
    description: item.description ? String(item.description) : '',
    fileName: String(item.fileName || 'form.pdf'),
    pdfBytes,
    fields: Array.isArray(item.fields) ? item.fields : [],
    pageCount: Math.max(1, Number(item.pageCount || 1)),
    thumbnailDataUrl: item.thumbnailDataUrl ? String(item.thumbnailDataUrl) : undefined,
    createdAt: Number(item.createdAt || Date.now()),
    updatedAt: Number(item.updatedAt || Date.now()),
  };
}

async function idbPutProject(project: PdfProject): Promise<PdfProject> {
  const db = await openDb();
  const cloned: PdfProject = {
    ...project,
    pdfBytes: cloneToUint8Array(project.pdfBytes),
    fields: project.fields.map((f) => ({ ...f })),
  };
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(PROJECTS_STORE, 'readwrite');
    const store = tx.objectStore(PROJECTS_STORE);
    store.put(cloned);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('IndexedDB project write failed'));
    tx.onabort = () => reject(tx.error || new Error('IndexedDB project write aborted'));
  });
  return cloned;
}

async function idbDeleteProject(id: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(PROJECTS_STORE, 'readwrite');
    const store = tx.objectStore(PROJECTS_STORE);
    store.delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('IndexedDB project delete failed'));
    tx.onabort = () => reject(tx.error || new Error('IndexedDB project delete aborted'));
  });
}

async function idbListHistory(): Promise<FormHistoryRecord[]> {
  const db = await openDb();
  const rawItems = await new Promise<any[]>((resolve, reject) => {
    const tx = db.transaction(HISTORY_STORE, 'readonly');
    const store = tx.objectStore(HISTORY_STORE);
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result as any[]) || []);
    req.onerror = () => reject(req.error || new Error('Failed to read local history'));
    tx.onerror = () => reject(tx.error || new Error('Failed to read local history'));
  });

  const normalized: FormHistoryRecord[] = [];
  for (const item of rawItems) {
    if (!item || !item.id) continue;
    const [blankPdfBytes, exportedPdfBytes] = await Promise.all([
      normalizeBinaryToUint8Array(item.blankPdfBytes),
      normalizeBinaryToUint8Array(item.exportedPdfBytes),
    ]);
    normalized.push({
      id: String(item.id),
      dateKey: String(item.dateKey || getLocalDateKey(new Date(item.createdAt || Date.now()))),
      createdAt: Number(item.createdAt || Date.now()),
      action: item.action === 'print' ? 'print' : 'download',
      projectId: item.projectId ? String(item.projectId) : undefined,
      projectName: String(item.projectName || 'Filled Form'),
      fileName: String(item.fileName || 'form.pdf'),
      customerSummary: String(item.customerSummary || 'Filled Form'),
      searchableText: String(item.searchableText || ''),
      pageCount: Math.max(1, Number(item.pageCount || 1)),
      blankPdfBytes,
      exportedPdfBytes,
      fields: Array.isArray(item.fields) ? item.fields : [],
      thumbnailDataUrl: item.thumbnailDataUrl ? String(item.thumbnailDataUrl) : undefined,
    });
  }
  normalized.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  return normalized;
}

async function idbGetHistory(id: string): Promise<FormHistoryRecord | null> {
  const db = await openDb();
  const item = await new Promise<any>((resolve, reject) => {
    const tx = db.transaction(HISTORY_STORE, 'readonly');
    const store = tx.objectStore(HISTORY_STORE);
    const req = store.get(id);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error || new Error('Failed to read history record'));
    tx.onerror = () => reject(tx.error || new Error('Failed to read history record'));
  });
  if (!item || !item.id) return null;
  const [blankPdfBytes, exportedPdfBytes] = await Promise.all([
    normalizeBinaryToUint8Array(item.blankPdfBytes),
    normalizeBinaryToUint8Array(item.exportedPdfBytes),
  ]);
  return {
    id: String(item.id),
    dateKey: String(item.dateKey || getLocalDateKey(new Date(item.createdAt || Date.now()))),
    createdAt: Number(item.createdAt || Date.now()),
    action: item.action === 'print' ? 'print' : 'download',
    projectId: item.projectId ? String(item.projectId) : undefined,
    projectName: String(item.projectName || 'Filled Form'),
    fileName: String(item.fileName || 'form.pdf'),
    customerSummary: String(item.customerSummary || 'Filled Form'),
    searchableText: String(item.searchableText || ''),
    pageCount: Math.max(1, Number(item.pageCount || 1)),
    blankPdfBytes,
    exportedPdfBytes,
    fields: Array.isArray(item.fields) ? item.fields : [],
    thumbnailDataUrl: item.thumbnailDataUrl ? String(item.thumbnailDataUrl) : undefined,
  };
}

async function idbPutHistory(record: FormHistoryRecord): Promise<FormHistoryRecord> {
  const db = await openDb();
  const cloned: FormHistoryRecord = {
    ...record,
    blankPdfBytes: cloneToUint8Array(record.blankPdfBytes),
    exportedPdfBytes: cloneToUint8Array(record.exportedPdfBytes),
    fields: record.fields.map((f) => ({ ...f })),
  };
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(HISTORY_STORE, 'readwrite');
    const store = tx.objectStore(HISTORY_STORE);
    store.put(cloned);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('IndexedDB history write failed'));
    tx.onabort = () => reject(tx.error || new Error('IndexedDB history write aborted'));
  });
  return cloned;
}

async function idbDeleteHistory(id: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(HISTORY_STORE, 'readwrite');
    const store = tx.objectStore(HISTORY_STORE);
    store.delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('IndexedDB history delete failed'));
    tx.onabort = () => reject(tx.error || new Error('IndexedDB history delete aborted'));
  });
}

// ==========================================
// Server Sync Helpers (TiDB Backend)
// ==========================================

interface ServerProjectMeta {
  id: string;
  name: string;
  description?: string;
  fileName: string;
  fields: PdfField[];
  pageCount: number;
  thumbnailDataUrl?: string;
  createdAt: number;
  updatedAt: number;
}

interface ServerProjectFull extends ServerProjectMeta {
  pdfBase64: string;
}

interface ServerHistoryMeta {
  id: string;
  dateKey: string;
  createdAt: number;
  action: 'print' | 'download';
  projectId?: string;
  projectName: string;
  fileName: string;
  customerSummary: string;
  searchableText: string;
  pageCount: number;
  fields: PdfField[];
  thumbnailDataUrl?: string;
}

interface ServerHistoryFull extends ServerHistoryMeta {
  blankPdfBase64: string;
  exportedPdfBase64: string;
}

async function pushProjectToServer(project: PdfProject): Promise<void> {
  if (!project.pdfBytes || project.pdfBytes.byteLength === 0) return;
  await apiFetchJson('/api/pdf-editor/projects', {
    method: 'POST',
    body: JSON.stringify({
      id: project.id,
      name: project.name,
      description: project.description || '',
      fileName: project.fileName,
      fields: project.fields,
      pageCount: project.pageCount,
      thumbnailDataUrl: project.thumbnailDataUrl,
      pdfBase64: uint8ArrayToBase64(project.pdfBytes),
      createdAt: project.createdAt,
      updatedAt: project.updatedAt,
    }),
  });
}

async function pushHistoryToServer(record: FormHistoryRecord): Promise<void> {
  if (
    !record.blankPdfBytes ||
    record.blankPdfBytes.byteLength === 0 ||
    !record.exportedPdfBytes ||
    record.exportedPdfBytes.byteLength === 0
  ) {
    return;
  }
  await apiFetchJson('/api/pdf-editor/history', {
    method: 'POST',
    body: JSON.stringify({
      id: record.id,
      dateKey: record.dateKey,
      createdAt: record.createdAt,
      action: record.action,
      projectId: record.projectId,
      projectName: record.projectName,
      fileName: record.fileName,
      customerSummary: record.customerSummary,
      searchableText: record.searchableText,
      pageCount: record.pageCount,
      fields: record.fields,
      thumbnailDataUrl: record.thumbnailDataUrl,
      blankPdfBase64: uint8ArrayToBase64(record.blankPdfBytes),
      exportedPdfBase64: uint8ArrayToBase64(record.exportedPdfBytes),
    }),
  });
}

// ==========================================
// Public Hybrid CRUD: Projects (TiDB + IndexedDB)
// ==========================================

export async function listProjects(): Promise<PdfProject[]> {
  const [localRes, serverRes] = await Promise.allSettled([
    idbListProjects(),
    apiFetchJson<ServerProjectMeta[]>('/api/pdf-editor/projects'),
  ]);

  const localItems = localRes.status === 'fulfilled' ? localRes.value : [];
  const serverItems = serverRes.status === 'fulfilled' && Array.isArray(serverRes.value)
    ? serverRes.value
    : null;

  if (localRes.status === 'rejected' && serverRes.status === 'rejected') {
    throw new Error(
      `Could not load saved projects: ${
        (serverRes.reason as Error)?.message || (localRes.reason as Error)?.message || 'Storage error'
      }`
    );
  }

  const deletedIds = readIdSet(DELETED_PROJECTS_KEY);
  const syncedIds = readIdSet(SYNCED_PROJECTS_KEY);
  const byId = new Map<string, PdfProject>();
  const serverIdSet = new Set<string>();

  if (serverItems) {
    for (const s of serverItems) {
      if (inFlightDeletedProjectIds.has(s.id) || deletedIds.has(s.id)) {
        // Ensure a previously deleted project does not linger on the server
        void apiDeleteWithFallback(`/api/pdf-editor/projects/${encodeURIComponent(s.id)}`).catch(() => {});
        continue;
      }
      serverIdSet.add(s.id);
      syncedIds.add(s.id);
      byId.set(s.id, {
        id: s.id,
        name: s.name,
        description: s.description || '',
        fileName: s.fileName || 'form.pdf',
        pdfBytes: new Uint8Array(0), // Hydrated on open via ensureProjectPdfBytes
        fields: Array.isArray(s.fields) ? s.fields : [],
        pageCount: Math.max(1, Number(s.pageCount || 1)),
        thumbnailDataUrl: s.thumbnailDataUrl,
        createdAt: Number(s.createdAt || Date.now()),
        updatedAt: Number(s.updatedAt || Date.now()),
      });
    }
    writeIdSet(SYNCED_PROJECTS_KEY, syncedIds);
  }

  // Merge local IndexedDB projects; remove stale deleted items and only rescue truly unsynced offline projects
  const toRescue: PdfProject[] = [];
  const staleLocalIdsToPurge: string[] = [];
  for (const loc of localItems) {
    if (inFlightDeletedProjectIds.has(loc.id) || deletedIds.has(loc.id)) {
      staleLocalIdsToPurge.push(loc.id);
      continue;
    }
    const existing = byId.get(loc.id);
    if (!existing) {
      if (serverItems !== null && syncedIds.has(loc.id)) {
        // Previously synced to server, now gone from server => deleted elsewhere; purge local cache
        staleLocalIdsToPurge.push(loc.id);
        continue;
      }
      byId.set(loc.id, loc);
      if (serverItems !== null && loc.pdfBytes.byteLength > 0) {
        toRescue.push(loc);
      }
    } else if ((loc.updatedAt || 0) >= (existing.updatedAt || 0)) {
      byId.set(loc.id, {
        ...existing,
        ...loc,
        pdfBytes: loc.pdfBytes.byteLength > 0 ? loc.pdfBytes : existing.pdfBytes,
      });
    } else if (loc.pdfBytes.byteLength > 0) {
      // Server metadata is newer, keep cached local bytes for fast open if same file
      byId.set(loc.id, {
        ...existing,
        pdfBytes: loc.pdfBytes,
      });
    }
  }

  if (staleLocalIdsToPurge.length > 0) {
    void Promise.allSettled(staleLocalIdsToPurge.map((id) => idbDeleteProject(id)));
  }

  if (toRescue.length > 0) {
    void Promise.allSettled(
      toRescue.map(async (p) => {
        if (inFlightDeletedProjectIds.has(p.id) || readIdSet(DELETED_PROJECTS_KEY).has(p.id)) return;
        await pushProjectToServer(p);
        addIdToSet(SYNCED_PROJECTS_KEY, p.id);
      })
    );
  }

  const merged = Array.from(byId.values());
  merged.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  return merged;
}

export async function getProject(id: string): Promise<PdfProject | null> {
  try {
    const local = await idbGetProject(id);
    if (local && local.pdfBytes.byteLength > 0) {
      return local;
    }
  } catch (err) {
    console.warn('[SevaForm PDF] IndexedDB getProject fallback to server:', err);
  }

  try {
    const full = await apiFetchJson<ServerProjectFull>(
      `/api/pdf-editor/projects/${encodeURIComponent(id)}`
    );
    const decoded: PdfProject = {
      id: full.id,
      name: full.name,
      description: full.description || '',
      fileName: full.fileName || 'form.pdf',
      pdfBytes: base64ToUint8Array(full.pdfBase64),
      fields: Array.isArray(full.fields) ? full.fields : [],
      pageCount: Math.max(1, Number(full.pageCount || 1)),
      thumbnailDataUrl: full.thumbnailDataUrl,
      createdAt: Number(full.createdAt || Date.now()),
      updatedAt: Number(full.updatedAt || Date.now()),
    };
    void idbPutProject(decoded).catch(() => {});
    return decoded;
  } catch (err) {
    console.error('[SevaForm PDF] Failed to fetch project from server:', err);
    return null;
  }
}

export async function ensureProjectPdfBytes(project: PdfProject): Promise<PdfProject> {
  if (project.pdfBytes && project.pdfBytes.byteLength > 0) {
    return project;
  }
  const full = await getProject(project.id);
  if (!full || full.pdfBytes.byteLength === 0) {
    throw new Error('Could not load PDF file bytes for this saved project.');
  }
  return full;
}

export interface SaveProjectResult {
  project: PdfProject;
  savedLocally: boolean;
  syncedToServer: boolean;
  serverError?: string;
}

export async function saveProject(project: PdfProject): Promise<SaveProjectResult> {
  const normalized: PdfProject = {
    ...project,
    pdfBytes: cloneToUint8Array(project.pdfBytes),
    fields: project.fields.map((f) => ({ ...f })),
  };

  inFlightDeletedProjectIds.delete(normalized.id);
  removeIdFromSet(DELETED_PROJECTS_KEY, normalized.id);

  let savedLocally = false;
  let localErr: unknown = null;
  try {
    await idbPutProject(normalized);
    savedLocally = true;
  } catch (err) {
    localErr = err;
    console.error('[SevaForm PDF] IndexedDB saveProject error:', err);
  }

  let syncedToServer = false;
  let serverError: string | undefined;
  try {
    await pushProjectToServer(normalized);
    syncedToServer = true;
    addIdToSet(SYNCED_PROJECTS_KEY, normalized.id);
  } catch (err: any) {
    serverError = err?.message || 'Server sync failed';
    console.error('[SevaForm PDF] Server saveProject error:', err);
  }

  if (!savedLocally && !syncedToServer) {
    throw new Error(
      `Failed to save project: ${serverError || (localErr as Error)?.message || 'Storage error'}`
    );
  }

  return {
    project: normalized,
    savedLocally,
    syncedToServer,
    serverError,
  };
}

export async function deleteProject(id: string): Promise<void> {
  const cleanId = String(id || '').trim();
  if (!cleanId) throw new Error('Invalid project ID');

  inFlightDeletedProjectIds.add(cleanId);
  addIdToSet(DELETED_PROJECTS_KEY, cleanId);

  try {
    const [localRes, serverRes] = await Promise.allSettled([
      idbDeleteProject(cleanId),
      hasAuthToken()
        ? apiDeleteWithFallback(`/api/pdf-editor/projects/${encodeURIComponent(cleanId)}`)
        : Promise.resolve(),
    ]);

    if (serverRes.status === 'rejected') {
      const serverErr: any = serverRes.reason;
      const status = Number(serverErr?.status || 0);
      // 404 means already deleted on server; any other server failure should be reported
      if (status !== 404) {
        removeIdFromSet(DELETED_PROJECTS_KEY, cleanId);
        throw new Error(serverErr?.message || 'Failed to delete project from database');
      }
    }

    removeIdFromSet(SYNCED_PROJECTS_KEY, cleanId);

    if (localRes.status === 'rejected' && serverRes.status === 'rejected') {
      throw new Error(
        (serverRes.reason as Error)?.message ||
          (localRes.reason as Error)?.message ||
          'Failed to delete project'
      );
    }
  } finally {
    inFlightDeletedProjectIds.delete(cleanId);
  }
}

// ==========================================
// Public Hybrid CRUD: Date-Wise Form History
// ==========================================

export async function listFormHistory(): Promise<FormHistoryRecord[]> {
  const [localRes, serverRes] = await Promise.allSettled([
    idbListHistory(),
    apiFetchJson<ServerHistoryMeta[]>('/api/pdf-editor/history'),
  ]);

  const localItems = localRes.status === 'fulfilled' ? localRes.value : [];
  const serverItems = serverRes.status === 'fulfilled' && Array.isArray(serverRes.value)
    ? serverRes.value
    : null;

  if (localRes.status === 'rejected' && serverRes.status === 'rejected') {
    throw new Error(
      `Could not load form history: ${
        (serverRes.reason as Error)?.message || (localRes.reason as Error)?.message || 'Storage error'
      }`
    );
  }

  const deletedIds = readIdSet(DELETED_HISTORY_KEY);
  const syncedIds = readIdSet(SYNCED_HISTORY_KEY);
  const byId = new Map<string, FormHistoryRecord>();
  if (serverItems) {
    for (const s of serverItems) {
      if (inFlightDeletedHistoryIds.has(s.id) || deletedIds.has(s.id)) {
        void apiDeleteWithFallback(`/api/pdf-editor/history/${encodeURIComponent(s.id)}`).catch(() => {});
        continue;
      }
      syncedIds.add(s.id);
      byId.set(s.id, {
        id: s.id,
        dateKey: normalizeHistoryDateKey(s.dateKey, Number(s.createdAt || Date.now())),
        createdAt: Number(s.createdAt || Date.now()),
        action: s.action === 'print' ? 'print' : 'download',
        projectId: s.projectId,
        projectName: s.projectName || 'Filled Form',
        fileName: s.fileName || 'form.pdf',
        customerSummary: s.customerSummary || 'Filled Form',
        searchableText: s.searchableText || '',
        pageCount: Math.max(1, Number(s.pageCount || 1)),
        blankPdfBytes: new Uint8Array(0),
        exportedPdfBytes: new Uint8Array(0),
        fields: Array.isArray(s.fields) ? s.fields : [],
        thumbnailDataUrl: s.thumbnailDataUrl,
      });
    }
    writeIdSet(SYNCED_HISTORY_KEY, syncedIds);
  }

  const toRescue: FormHistoryRecord[] = [];
  const staleLocalIdsToPurge: string[] = [];
  for (const loc of localItems) {
    if (inFlightDeletedHistoryIds.has(loc.id) || deletedIds.has(loc.id)) {
      staleLocalIdsToPurge.push(loc.id);
      continue;
    }
    const existing = byId.get(loc.id);
    if (!existing) {
      if (serverItems !== null && syncedIds.has(loc.id)) {
        staleLocalIdsToPurge.push(loc.id);
        continue;
      }
      byId.set(loc.id, loc);
      if (
        serverItems !== null &&
        loc.blankPdfBytes.byteLength > 0 &&
        loc.exportedPdfBytes.byteLength > 0
      ) {
        toRescue.push(loc);
      }
    } else if (loc.blankPdfBytes.byteLength > 0 && loc.exportedPdfBytes.byteLength > 0) {
      byId.set(loc.id, {
        ...existing,
        blankPdfBytes: loc.blankPdfBytes,
        exportedPdfBytes: loc.exportedPdfBytes,
      });
    }
  }

  if (staleLocalIdsToPurge.length > 0) {
    void Promise.allSettled(staleLocalIdsToPurge.map((id) => idbDeleteHistory(id)));
  }

  if (toRescue.length > 0) {
    void Promise.allSettled(
      toRescue.map(async (h) => {
        if (inFlightDeletedHistoryIds.has(h.id) || readIdSet(DELETED_HISTORY_KEY).has(h.id)) return;
        await pushHistoryToServer(h);
        addIdToSet(SYNCED_HISTORY_KEY, h.id);
      })
    );
  }

  const merged = Array.from(byId.values());
  merged.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  return merged;
}

export async function getFormHistoryById(id: string): Promise<FormHistoryRecord | null> {
  try {
    const local = await idbGetHistory(id);
    if (local && local.blankPdfBytes.byteLength > 0 && local.exportedPdfBytes.byteLength > 0) {
      return local;
    }
  } catch (err) {
    console.warn('[SevaForm PDF] IndexedDB getHistory fallback to server:', err);
  }

  try {
    const full = await apiFetchJson<ServerHistoryFull>(
      `/api/pdf-editor/history/${encodeURIComponent(id)}`
    );
    const decoded: FormHistoryRecord = {
      id: full.id,
      dateKey: normalizeHistoryDateKey(full.dateKey, Number(full.createdAt || Date.now())),
      createdAt: Number(full.createdAt || Date.now()),
      action: full.action === 'print' ? 'print' : 'download',
      projectId: full.projectId,
      projectName: full.projectName || 'Filled Form',
      fileName: full.fileName || 'form.pdf',
      customerSummary: full.customerSummary || 'Filled Form',
      searchableText: full.searchableText || '',
      pageCount: Math.max(1, Number(full.pageCount || 1)),
      blankPdfBytes: base64ToUint8Array(full.blankPdfBase64),
      exportedPdfBytes: base64ToUint8Array(full.exportedPdfBase64),
      fields: Array.isArray(full.fields) ? full.fields : [],
      thumbnailDataUrl: full.thumbnailDataUrl,
    };
    void idbPutHistory(decoded).catch(() => {});
    return decoded;
  } catch (err) {
    console.error('[SevaForm PDF] Failed to fetch history record from server:', err);
    return null;
  }
}

export async function ensureHistoryPdfBytes(
  record: FormHistoryRecord
): Promise<FormHistoryRecord> {
  if (
    record.blankPdfBytes &&
    record.blankPdfBytes.byteLength > 0 &&
    record.exportedPdfBytes &&
    record.exportedPdfBytes.byteLength > 0
  ) {
    return record;
  }
  const full = await getFormHistoryById(record.id);
  if (!full || full.exportedPdfBytes.byteLength === 0) {
    throw new Error('Could not load saved PDF bytes for this history entry.');
  }
  return full;
}

export async function saveFormHistory(
  record: FormHistoryRecord
): Promise<{ record: FormHistoryRecord; savedLocally: boolean; syncedToServer: boolean; serverError?: string }> {
  const normalized: FormHistoryRecord = {
    ...record,
    blankPdfBytes: cloneToUint8Array(record.blankPdfBytes),
    exportedPdfBytes: cloneToUint8Array(record.exportedPdfBytes),
    fields: record.fields.map((f) => ({ ...f })),
  };

  let savedLocally = false;
  let localErr: unknown = null;
  inFlightDeletedHistoryIds.delete(normalized.id);
  removeIdFromSet(DELETED_HISTORY_KEY, normalized.id);
  try {
    await idbPutHistory(normalized);
    savedLocally = true;
  } catch (err) {
    localErr = err;
    console.error('[SevaForm PDF] IndexedDB saveFormHistory error:', err);
  }

  let syncedToServer = false;
  let serverError: string | undefined;
  try {
    await pushHistoryToServer(normalized);
    syncedToServer = true;
    addIdToSet(SYNCED_HISTORY_KEY, normalized.id);
  } catch (err: any) {
    serverError = err?.message || 'Server sync failed';
    console.error('[SevaForm PDF] Server saveFormHistory error:', err);
  }

  if (!savedLocally && !syncedToServer) {
    throw new Error(
      `Failed to save form history: ${serverError || (localErr as Error)?.message || 'Storage error'}`
    );
  }

  return { record: normalized, savedLocally, syncedToServer, serverError };
}

export async function deleteFormHistory(id: string): Promise<void> {
  const cleanId = String(id || '').trim();
  if (!cleanId) throw new Error('Invalid history ID');

  inFlightDeletedHistoryIds.add(cleanId);
  addIdToSet(DELETED_HISTORY_KEY, cleanId);

  try {
    const [localRes, serverRes] = await Promise.allSettled([
      idbDeleteHistory(cleanId),
      hasAuthToken()
        ? apiDeleteWithFallback(`/api/pdf-editor/history/${encodeURIComponent(cleanId)}`)
        : Promise.resolve(),
    ]);

    if (serverRes.status === 'rejected') {
      const serverErr: any = serverRes.reason;
      const status = Number(serverErr?.status || 0);
      if (status !== 404) {
        removeIdFromSet(DELETED_HISTORY_KEY, cleanId);
        throw new Error(serverErr?.message || 'Failed to delete history entry from database');
      }
    }

    removeIdFromSet(SYNCED_HISTORY_KEY, cleanId);

    if (localRes.status === 'rejected' && serverRes.status === 'rejected') {
      throw new Error(
        (serverRes.reason as Error)?.message ||
          (localRes.reason as Error)?.message ||
          'Failed to delete history entry'
      );
    }
  } finally {
    inFlightDeletedHistoryIds.delete(cleanId);
  }
}

export async function countHistoryForDate(dateKey: string): Promise<number> {
  const list = await listFormHistory();
  return list.filter((r) => r.dateKey === dateKey).length;
}

// ==========================================
// Unified JSON Backup Export & Import (Projects + History)
// ==========================================

export async function exportAllDataBackupJson(): Promise<{
  json: string;
  projectCount: number;
  historyCount: number;
}> {
  const [projects, history] = await Promise.all([listProjects(), listFormHistory()]);

  const serializedProjects: SerializedPdfProject[] = [];
  for (const p of projects) {
    try {
      const full = await ensureProjectPdfBytes(p);
      serializedProjects.push({
        id: full.id,
        name: full.name,
        description: full.description,
        fileName: full.fileName,
        pdfBase64: uint8ArrayToBase64(full.pdfBytes),
        fields: full.fields,
        pageCount: full.pageCount,
        thumbnailDataUrl: full.thumbnailDataUrl,
        createdAt: full.createdAt,
        updatedAt: full.updatedAt,
      });
    } catch {
      // Skip corrupted item rather than aborting entire backup
    }
  }

  const serializedHistory: SerializedFormHistoryRecord[] = [];
  for (const h of history) {
    try {
      const full = await ensureHistoryPdfBytes(h);
      serializedHistory.push({
        id: full.id,
        dateKey: full.dateKey,
        createdAt: full.createdAt,
        action: full.action,
        projectId: full.projectId,
        projectName: full.projectName,
        fileName: full.fileName,
        customerSummary: full.customerSummary,
        searchableText: full.searchableText,
        pageCount: full.pageCount,
        blankPdfBase64: uint8ArrayToBase64(full.blankPdfBytes),
        exportedPdfBase64: uint8ArrayToBase64(full.exportedPdfBytes),
        fields: full.fields,
        thumbnailDataUrl: full.thumbnailDataUrl,
      });
    } catch {
      // Skip corrupted item rather than aborting entire backup
    }
  }

  const bundle: ProjectBackupBundle = {
    app: 'sevaform-pdf',
    version: DB_VERSION,
    exportedAt: Date.now(),
    projects: serializedProjects,
    formHistory: serializedHistory,
  };

  return {
    json: JSON.stringify(bundle, null, 2),
    projectCount: serializedProjects.length,
    historyCount: serializedHistory.length,
  };
}

export async function importAllDataBackupJson(
  jsonText: string
): Promise<{ projectsImported: number; historyImported: number }> {
  const parsed = JSON.parse(jsonText) as Partial<ProjectBackupBundle>;
  if (!parsed || (!Array.isArray(parsed.projects) && !Array.isArray(parsed.formHistory))) {
    throw new Error('Invalid SevaForm PDF backup file.');
  }

  let projectsImported = 0;
  if (Array.isArray(parsed.projects)) {
    for (const item of parsed.projects) {
      if (!item || !item.name || !item.pdfBase64 || !Array.isArray(item.fields)) continue;
      const pdfBytes = base64ToUint8Array(item.pdfBase64);
      const project: PdfProject = {
        id: item.id || generateUid('proj'),
        name: item.name,
        description: item.description || '',
        fileName: item.fileName || `${item.name}.pdf`,
        pdfBytes,
        fields: item.fields,
        pageCount: item.pageCount || 1,
        thumbnailDataUrl: item.thumbnailDataUrl,
        createdAt: item.createdAt || Date.now(),
        updatedAt: item.updatedAt || Date.now(),
      };
      await saveProject(project);
      projectsImported++;
    }
  }

  let historyImported = 0;
  if (Array.isArray(parsed.formHistory)) {
    for (const item of parsed.formHistory) {
      if (
        !item ||
        !item.blankPdfBase64 ||
        !item.exportedPdfBase64 ||
        !Array.isArray(item.fields)
      ) {
        continue;
      }
      const record: FormHistoryRecord = {
        id: item.id || generateUid('hist'),
        dateKey: item.dateKey || getLocalDateKey(new Date(item.createdAt || Date.now())),
        createdAt: item.createdAt || Date.now(),
        action: item.action === 'print' ? 'print' : 'download',
        projectId: item.projectId,
        projectName: item.projectName || 'Filled Form',
        fileName: item.fileName || 'form.pdf',
        customerSummary: item.customerSummary || 'Filled Form',
        searchableText: item.searchableText || '',
        pageCount: item.pageCount || 1,
        blankPdfBytes: base64ToUint8Array(item.blankPdfBase64),
        exportedPdfBytes: base64ToUint8Array(item.exportedPdfBase64),
        fields: item.fields,
        thumbnailDataUrl: item.thumbnailDataUrl,
      };
      await saveFormHistory(record);
      historyImported++;
    }
  }

  return { projectsImported, historyImported };
}

// Backwards-compatible aliases
export async function exportProjectsBackupJson(): Promise<string> {
  const { json } = await exportAllDataBackupJson();
  return json;
}

export async function importProjectsBackupJson(jsonText: string): Promise<number> {
  const { projectsImported } = await importAllDataBackupJson(jsonText);
  return projectsImported;
}
