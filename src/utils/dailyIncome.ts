import { normalizeDateToYMD } from './dateUtils.js';

export type ReceivedPaymentMode = 'Cash' | 'Online';

export interface DailyIncomeCollectionLike {
  id: string;
  sourceType: string;
  sourceId: string | number;
  workerName?: string;
  mhNumber?: string;
  paymentDate?: string;
  paymentAmount?: number | string | null;
  paymentMode?: string | null;
  operatorName?: string;
  taluka?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface DailyRegistrationLike {
  id: string | number;
  workerName?: string;
  mhNumber?: string;
  registrationDate?: string;
  paymentAmount?: number | string | null;
  feePaid?: number | string | null;
  paymentMode?: string | null;
  operatorName?: string;
  taluka?: string;
  fromSource?: string;
  status?: string;
}

export interface DailyRenewalLike {
  id: string | number;
  workerName?: string;
  mhNumber?: string;
  renewalDate?: string;
  paymentAmount?: number | string | null;
  feeAmount?: number | string | null;
  paymentMode?: string | null;
  operatorName?: string;
  taluka?: string;
  fromSource?: string;
  status?: string;
}

export interface DailyClaimLike {
  id: string | number;
  claimDate?: string;
}

export interface EffectiveDailyIncomeEntry {
  id: string;
  sourceType: 'Registration' | 'Renewal' | string;
  sourceId: string;
  workerName: string;
  mhNumber: string;
  paymentDate: string;
  paymentAmount: number;
  paymentMode: ReceivedPaymentMode;
  operatorName: string;
  taluka: string;
  fromIncomeCollection: boolean;
}

export interface DailyWorkAndIncomeResult {
  date: string;
  dailyRegCount: number;
  dailyRenCount: number;
  dailyClmCount: number;
  dailyWorkCount: number;
  cashIncome: number;
  onlineIncome: number;
  totalIncome: number;
  regIncome: number;
  renIncome: number;
  effectiveDailyIncomes: EffectiveDailyIncomeEntry[];
  dailyIncomeBySourceKey: Map<string, EffectiveDailyIncomeEntry>;
  allLinkedSourceKeys: Set<string>;
}

export const DASHBOARD_DATA_CHANGED_EVENT = 'om-dashboard-data-changed';

export function dispatchDashboardDataChanged(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(DASHBOARD_DATA_CHANGED_EVENT));
  }
}

/**
 * Strictly validates received payment modes.
 * Only actual 'Cash' and 'Online' payments are counted.
 * Excludes 'Pending', 'Unpaid', 'N/A', empty strings, null, undefined, or any other value.
 */
export function normalizeReceivedPaymentMode(mode: unknown): ReceivedPaymentMode | null {
  if (typeof mode !== 'string') return null;
  const cleaned = mode.trim().toLowerCase();
  if (cleaned === 'cash') return 'Cash';
  if (cleaned === 'online') return 'Online';
  return null;
}

/**
 * Validates that a payment represents actual received Cash or Online income (> 0).
 */
export function parseValidReceivedPayment(
  amount: unknown,
  mode: unknown
): { amount: number; mode: ReceivedPaymentMode } | null {
  const validMode = normalizeReceivedPaymentMode(mode);
  if (!validMode) return null;
  const numericAmount = Number(amount);
  if (!Number.isFinite(numericAmount) || numericAmount <= 0) return null;
  return {
    amount: Math.round(numericAmount * 100) / 100,
    mode: validMode,
  };
}

export function buildIncomeSourceKey(
  sourceType: string,
  sourceId: string | number
): string {
  return `${String(sourceType || '').trim().toLowerCase()}:${String(sourceId ?? '').trim().toLowerCase()}`;
}

function normalizeSourceTypeLabel(raw: unknown): 'Registration' | 'Renewal' | string {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'registration') return 'Registration';
  if (s === 'renewal') return 'Renewal';
  return String(raw || '').trim() || 'Other';
}

/**
 * Canonical Daily Work & Income calculator shared between:
 * - Backend `getMySQLDashboardSummary()` (`src/db/mysql.ts`)
 * - Frontend Daily Operational Work & Income Audit (`src/components/ReportsModule.tsx`)
 * - Frontend Dashboard fallback (`src/components/DashboardView.tsx`)
 *
 * Rules enforced identically everywhere:
 * 1. Includes all valid received `income_collections` records on `targetDate` (Cash/Online, amount > 0).
 * 2. Falls back to valid received Registration and Renewal payments on `targetDate` when no linked
 *    `income_collections` record exists for that Registration/Renewal.
 * 3. Prevents duplicate counting whenever an `income_collections` record already exists for a source.
 * 4. Excludes Pending, Unpaid, N/A, zero, or negative amounts.
 * 5. Guarantees `cashIncome + onlineIncome === totalIncome`.
 */
export function computeDailyWorkAndIncome(params: {
  targetDate: string;
  incomeCollections: DailyIncomeCollectionLike[];
  registrations: DailyRegistrationLike[];
  renewals: DailyRenewalLike[];
  claims?: DailyClaimLike[];
  extraLinkedSourceKeys?: Iterable<string>;
}): DailyWorkAndIncomeResult {
  const normalizedTarget = normalizeDateToYMD(params.targetDate) || params.targetDate;

  const dailyRegs = (params.registrations || []).filter(
    (r) => normalizeDateToYMD(r.registrationDate) === normalizedTarget
  );
  const dailyRens = (params.renewals || []).filter(
    (r) => normalizeDateToYMD(r.renewalDate) === normalizedTarget
  );
  const dailyClms = (params.claims || []).filter(
    (c) => normalizeDateToYMD(c.claimDate) === normalizedTarget
  );

  // Track all Registration/Renewal source keys that already exist in income_collections
  // so they are NEVER double-counted via fallback.
  const allLinkedSourceKeys = new Set<string>();
  if (params.extraLinkedSourceKeys) {
    for (const k of params.extraLinkedSourceKeys) {
      if (k) allLinkedSourceKeys.add(k.toLowerCase());
    }
  }

  const dailyIncomeBySourceKey = new Map<string, EffectiveDailyIncomeEntry>();
  const effectiveDailyIncomes: EffectiveDailyIncomeEntry[] = [];

  for (const item of params.incomeCollections || []) {
    const sourceType = normalizeSourceTypeLabel(item.sourceType);
    const sourceId = String(item.sourceId ?? '').trim();
    const sourceKey = sourceId ? buildIncomeSourceKey(sourceType, sourceId) : '';
    if (sourceKey) {
      allLinkedSourceKeys.add(sourceKey);
    }

    const itemDate = normalizeDateToYMD(item.paymentDate);
    if (itemDate !== normalizedTarget) continue;

    const parsed = parseValidReceivedPayment(item.paymentAmount, item.paymentMode);
    if (!parsed) continue;

    const entry: EffectiveDailyIncomeEntry = {
      id: String(item.id || `INC-${sourceType}-${sourceId}`),
      sourceType,
      sourceId,
      workerName: String(item.workerName || ''),
      mhNumber: String(item.mhNumber || ''),
      paymentDate: itemDate,
      paymentAmount: parsed.amount,
      paymentMode: parsed.mode,
      operatorName: String(item.operatorName || ''),
      taluka: String(item.taluka || ''),
      fromIncomeCollection: true,
    };

    effectiveDailyIncomes.push(entry);
    if (sourceKey) {
      dailyIncomeBySourceKey.set(sourceKey, entry);
    }
  }

  // Fallback for Registration payments without a linked income_collections record
  for (const r of dailyRegs) {
    const sourceId = String(r.id ?? '').trim();
    const key = buildIncomeSourceKey('Registration', sourceId);
    if (allLinkedSourceKeys.has(key)) continue;

    const rawAmt =
      r.paymentAmount !== undefined && r.paymentAmount !== null
        ? r.paymentAmount
        : r.feePaid;
    const parsed = parseValidReceivedPayment(rawAmt, r.paymentMode);
    if (!parsed) continue;

    const entry: EffectiveDailyIncomeEntry = {
      id: `SYNC-REG-${sourceId}`,
      sourceType: 'Registration',
      sourceId,
      workerName: String(r.workerName || ''),
      mhNumber: String(r.mhNumber || ''),
      paymentDate: normalizedTarget,
      paymentAmount: parsed.amount,
      paymentMode: parsed.mode,
      operatorName: String(r.operatorName || ''),
      taluka: String(r.taluka || ''),
      fromIncomeCollection: false,
    };
    effectiveDailyIncomes.push(entry);
    dailyIncomeBySourceKey.set(key, entry);
  }

  // Fallback for Renewal payments without a linked income_collections record
  for (const rn of dailyRens) {
    const sourceId = String(rn.id ?? '').trim();
    const key = buildIncomeSourceKey('Renewal', sourceId);
    if (allLinkedSourceKeys.has(key)) continue;

    const rawAmt =
      rn.paymentAmount !== undefined && rn.paymentAmount !== null
        ? rn.paymentAmount
        : rn.feeAmount;
    const parsed = parseValidReceivedPayment(rawAmt, rn.paymentMode);
    if (!parsed) continue;

    const entry: EffectiveDailyIncomeEntry = {
      id: `SYNC-REN-${sourceId}`,
      sourceType: 'Renewal',
      sourceId,
      workerName: String(rn.workerName || ''),
      mhNumber: String(rn.mhNumber || ''),
      paymentDate: normalizedTarget,
      paymentAmount: parsed.amount,
      paymentMode: parsed.mode,
      operatorName: String(rn.operatorName || ''),
      taluka: String(rn.taluka || ''),
      fromIncomeCollection: false,
    };
    effectiveDailyIncomes.push(entry);
    dailyIncomeBySourceKey.set(key, entry);
  }

  let cashIncome = 0;
  let onlineIncome = 0;
  let regIncome = 0;
  let renIncome = 0;

  for (const entry of effectiveDailyIncomes) {
    if (entry.paymentMode === 'Cash') {
      cashIncome += entry.paymentAmount;
    } else if (entry.paymentMode === 'Online') {
      onlineIncome += entry.paymentAmount;
    }

    if (entry.sourceType === 'Registration') {
      regIncome += entry.paymentAmount;
    } else if (entry.sourceType === 'Renewal') {
      renIncome += entry.paymentAmount;
    }
  }

  cashIncome = Math.round(cashIncome * 100) / 100;
  onlineIncome = Math.round(onlineIncome * 100) / 100;
  regIncome = Math.round(regIncome * 100) / 100;
  renIncome = Math.round(renIncome * 100) / 100;
  const totalIncome = Math.round((cashIncome + onlineIncome) * 100) / 100;

  return {
    date: normalizedTarget,
    dailyRegCount: dailyRegs.length,
    dailyRenCount: dailyRens.length,
    dailyClmCount: dailyClms.length,
    dailyWorkCount: dailyRegs.length + dailyRens.length + dailyClms.length,
    cashIncome,
    onlineIncome,
    totalIncome,
    regIncome,
    renIncome,
    effectiveDailyIncomes,
    dailyIncomeBySourceKey,
    allLinkedSourceKeys,
  };
}
