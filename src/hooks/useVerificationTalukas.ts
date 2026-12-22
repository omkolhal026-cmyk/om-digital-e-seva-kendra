import { useState, useEffect, useCallback, useMemo } from 'react';
import type { VerificationTalukaRecord } from '../types';
import { useLiveSync } from './useLiveSync';

export const VERIFICATION_TALUKAS_UPDATED_EVENT = 'verification-talukas-updated';

let cachedTalukas: VerificationTalukaRecord[] | null = null;
let inFlightFetch: Promise<VerificationTalukaRecord[]> | null = null;

function getAuthHeaders(): Record<string, string> {
  const token = sessionStorage.getItem('om_eseva_token') || '';
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function fetchVerificationTalukasFromApi(forceRefresh = false): Promise<VerificationTalukaRecord[]> {
  if (!forceRefresh && cachedTalukas && cachedTalukas.length > 0) {
    return cachedTalukas;
  }
  if (!forceRefresh && inFlightFetch) {
    return inFlightFetch;
  }

  inFlightFetch = (async () => {
    try {
      const res = await fetch('/api/verification-talukas', {
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders(),
        },
      });
      if (!res.ok) {
        throw new Error('Failed to load Verification Talukas');
      }
      const data = await res.json();
      if (Array.isArray(data)) {
        cachedTalukas = data;
        return data;
      }
      return cachedTalukas || [];
    } catch (err) {
      console.warn('[useVerificationTalukas] Fetch notice:', err);
      return cachedTalukas || [];
    } finally {
      inFlightFetch = null;
    }
  })();

  return inFlightFetch;
}

export function dispatchVerificationTalukasUpdated(detail?: {
  action?: 'add' | 'edit' | 'delete';
  name?: string;
  oldName?: string;
}): void {
  cachedTalukas = null;
  window.dispatchEvent(new CustomEvent(VERIFICATION_TALUKAS_UPDATED_EVENT, { detail }));
}

export function clearVerificationTalukasCache(): void {
  cachedTalukas = null;
}

/**
 * Ensures any existing historical taluka value on an edited record remains selectable
 * even if the master list was later edited.
 */
export function buildTalukaOptionsWithValue(
  masterNames: string[],
  currentValue?: string
): string[] {
  const cleanCurrent = String(currentValue || '').trim();
  if (!cleanCurrent) return masterNames;
  const exists = masterNames.some(
    (t) => t.trim().toLowerCase() === cleanCurrent.toLowerCase()
  );
  return exists ? masterNames : [cleanCurrent, ...masterNames];
}

/**
 * Case-insensitive lookup matching an input value against the live master Taluka list.
 */
export function matchMasterTaluka(
  masterNames: string[],
  candidate?: string
): string | undefined {
  const clean = String(candidate || '').trim().toLowerCase();
  if (!clean) return undefined;
  return masterNames.find((t) => t.trim().toLowerCase() === clean);
}

export function useVerificationTalukas() {
  const [talukas, setTalukas] = useState<VerificationTalukaRecord[]>(() => cachedTalukas || []);
  const [isLoading, setIsLoading] = useState<boolean>(!cachedTalukas);

  const refresh = useCallback(async (force = true) => {
    setIsLoading(true);
    const list = await fetchVerificationTalukasFromApi(force);
    setTalukas(list);
    setIsLoading(false);
    return list;
  }, []);

  useEffect(() => {
    let active = true;
    fetchVerificationTalukasFromApi(false).then((list) => {
      if (active) {
        setTalukas(list);
        setIsLoading(false);
      }
    });

    const onUpdated = () => {
      fetchVerificationTalukasFromApi(true).then((list) => {
        if (active) {
          setTalukas(list);
          setIsLoading(false);
        }
      });
    };

    window.addEventListener(VERIFICATION_TALUKAS_UPDATED_EVENT, onUpdated);
    return () => {
      active = false;
      window.removeEventListener(VERIFICATION_TALUKAS_UPDATED_EVENT, onUpdated);
    };
  }, []);

  useLiveSync(['persons'], async () => {
    const list = await fetchVerificationTalukasFromApi(true);
    setTalukas(list);
  });

  const talukaNames = useMemo(() => talukas.map((t) => t.name), [talukas]);

  return {
    talukas,
    talukaNames,
    isLoading,
    refresh,
  };
}
