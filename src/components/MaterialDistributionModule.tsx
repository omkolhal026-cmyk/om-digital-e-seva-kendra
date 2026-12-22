import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  Boxes,
  CheckCircle2,
  XCircle,
  Clock,
  Search,
  Download,
  RefreshCw,
  AlertTriangle,
  Phone,
  MapPin,
  Undo2,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
  Plus,
  Check,
  Loader2,
  LayoutGrid,
  Table as TableIcon,
  Calendar,
  Copy,
  RotateCcw,
  X,
  Zap,
  Edit3,
  PackageCheck,
  ArrowRight,
  User as UserIcon,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import {
  MaterialDistributionRecord,
  MaterialStatus,
  MaterialInventoryRecord,
  User,
} from '../types';
import { LoadingAnimation } from './LoadingAnimation';
import { FromSourceFilterSelect } from './FromSourceFilterSelect';
import { toast } from '../utils/toastConfig';
import { getTodayIST } from '../utils/dateUtils';
import { useLiveSync } from '../hooks/useLiveSync';

interface MaterialDistributionModuleProps {
  currentUser: User;
  onRefreshData?: () => void;
}

type TabType =
  | 'all'
  | 'bhandi_pending'
  | 'peti_bag_pending'
  | 'given'
  | 'not_eligible'
  | 'legacy_unverified';

type KitGroup = 'bhandi' | 'peti_bag';

const KIT_META: Record<
  KitGroup,
  { marathi: string; english: string; desc: string }
> = {
  bhandi: {
    marathi: 'भांडी',
    english: 'Utensils',
    desc: 'स्टील भांडी संच (Cooking Utensils)',
  },
  peti_bag: {
    marathi: 'पेटी + बॅग',
    english: 'Trunk Box & Safety Bag',
    desc: 'स्टील पेटी व सुरक्षा बॅग एकत्रित संच (Trunk Box + Safety Kit Bag)',
  },
};

const PAGE_SIZE_OPTIONS = [25, 50, 100] as const;

// Merged Peti + Bag status helpers (preserves 100% compatibility with separate peti_status & bag_status DB columns)
const getPetiBagStatus = (r: MaterialDistributionRecord): MaterialStatus => {
  if (r.petiStatus === 'Pending' || r.bagStatus === 'Pending') return 'Pending';
  if (r.petiStatus === 'Given' || r.bagStatus === 'Given') return 'Given';
  return 'Not Eligible';
};

const getPetiBagGivenDate = (r: MaterialDistributionRecord): string | undefined =>
  r.petiGivenDate || r.bagGivenDate;

const getPetiBagGivenBy = (r: MaterialDistributionRecord): string | undefined =>
  r.petiGivenBy || r.bagGivenBy;

const getPetiBagNotEligibleReason = (
  r: MaterialDistributionRecord
): string | undefined => r.petiNotEligibleReason || r.bagNotEligibleReason;

const getStockTone = (stock: number) => {
  if (stock <= 0) {
    return {
      pill: 'bg-rose-50 border-rose-200 text-rose-800',
      badge: 'bg-rose-600 text-white',
      dot: 'bg-rose-500',
      label: 'Out',
    };
  }
  if (stock <= 15) {
    return {
      pill: 'bg-amber-50 border-amber-200 text-amber-900',
      badge: 'bg-amber-500 text-white',
      dot: 'bg-amber-500',
      label: 'Low',
    };
  }
  return {
    pill: 'bg-slate-50 border-slate-200 text-slate-800',
    badge: 'bg-emerald-600 text-white',
    dot: 'bg-emerald-500',
    label: '',
  };
};

// Interactive Status Pill for kit group (भांडी or merged पेटी + बॅग)
interface KitStatusPillProps {
  kitGroup: KitGroup;
  status: MaterialStatus;
  givenDate?: string;
  givenBy?: string;
  notEligibleReason?: string;
  isUpdating: boolean;
  isAdmin: boolean;
  compact?: boolean;
  onClick: () => void;
}

const KitStatusPill: React.FC<KitStatusPillProps> = React.memo(
  ({
    kitGroup,
    status,
    givenDate,
    givenBy,
    notEligibleReason,
    isUpdating,
    isAdmin,
    compact = false,
    onClick,
  }) => {
    const label = KIT_META[kitGroup].marathi;
    const isGiven = status === 'Given';
    const isNotEligible = status === 'Not Eligible';

    const titleText = isGiven
      ? `${label}: Given${givenDate ? ` on ${givenDate}` : ''}${givenBy ? ` by ${givenBy}` : ''}${
          isAdmin ? ' (Click to revert to Pending)' : ''
        }`
      : isNotEligible
      ? `${label}: Not Eligible${notEligibleReason ? ` — ${notEligibleReason}` : ''}${
          isAdmin ? ' (Click to revert to Pending)' : ''
        }`
      : `${label}: Pending — Click to mark as Given`;

    const colorClasses = isGiven
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100/80'
      : isNotEligible
      ? 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100/70'
      : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100/90 hover:border-amber-300';

    const interactiveCursor = isUpdating
      ? 'cursor-wait opacity-80'
      : status === 'Pending' || isAdmin
      ? 'cursor-pointer active:scale-[0.98]'
      : 'cursor-default';

    return (
      <button
        type="button"
        onClick={onClick}
        disabled={isUpdating}
        title={titleText}
        className={`inline-flex items-center justify-center gap-1.5 rounded-lg border font-semibold transition-all duration-150 whitespace-nowrap shrink-0 ${
          compact ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-xs'
        } ${colorClasses} ${interactiveCursor}`}
      >
        {isUpdating ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
        ) : isGiven ? (
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
        ) : isNotEligible ? (
          <XCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
        ) : (
          <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
        )}
        <span>{compact ? (isGiven ? 'Given' : isNotEligible ? 'N/E' : 'Pending') : label}</span>
        {!compact && (
          <span className="text-[10px] opacity-80 font-medium">
            {isGiven ? '✓' : isNotEligible ? '✕' : '•'}
          </span>
        )}
      </button>
    );
  }
);
KitStatusPill.displayName = 'KitStatusPill';

// Memoized Table Row Component (prevents full-list re-renders on single kit toggle)
interface MaterialTableRowProps {
  record: MaterialDistributionRecord;
  rowIndex: number;
  isAdmin: boolean;
  isCopied: boolean;
  updatingBhandi: boolean;
  updatingPetiBag: boolean;
  updatingAll: boolean;
  onToggleKit: (record: MaterialDistributionRecord, kitGroup: KitGroup) => void;
  onGiveAll: (record: MaterialDistributionRecord) => void;
  onOpenQuickEdit: (record: MaterialDistributionRecord) => void;
  onOpenNotEligible: (
    record: MaterialDistributionRecord,
    materialType: 'bhandi' | 'peti_bag' | 'all'
  ) => void;
  onRevertAll: (record: MaterialDistributionRecord) => void;
  onCopyMh: (mhNumber: string) => void;
}

const MaterialTableRow: React.FC<MaterialTableRowProps> = React.memo(
  ({
    record,
    rowIndex,
    isAdmin,
    isCopied,
    updatingBhandi,
    updatingPetiBag,
    updatingAll,
    onToggleKit,
    onGiveAll,
    onOpenQuickEdit,
    onOpenNotEligible,
    onRevertAll,
    onCopyMh,
  }) => {
    const petiBagStatus = getPetiBagStatus(record);
    const petiBagDate = getPetiBagGivenDate(record);
    const petiBagBy = getPetiBagGivenBy(record);
    const petiBagReason = getPetiBagNotEligibleReason(record);

    const hasPending =
      record.bhandiStatus === 'Pending' || petiBagStatus === 'Pending';

    const hasRevertible =
      record.bhandiStatus !== 'Pending' ||
      record.petiStatus !== 'Pending' ||
      record.bagStatus !== 'Pending';

    const latestDate =
      record.bhandiGivenDate ||
      petiBagDate ||
      (record.updatedAt ? record.updatedAt.split('T')[0] : '');

    return (
      <tr className="group border-b border-slate-100 hover:bg-slate-50/90 transition-colors">
        <td className="px-3 py-2.5 text-xs font-mono tabular-nums text-slate-400 w-10">
          {rowIndex}
        </td>

        {/* Worker Name & MH Number */}
        <td className="px-3 py-2.5 min-w-[220px]">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-sm font-semibold text-slate-900 truncate max-w-[240px]">
                {record.workerName || 'Unknown Worker'}
              </span>
              {record.isLegacyRecord && (
                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-100 text-amber-800 border border-amber-200 whitespace-nowrap">
                  जुनी नोंद
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
              <button
                type="button"
                onClick={() => onCopyMh(record.mhNumber)}
                title="Copy MH Number"
                className="inline-flex items-center gap-1 text-xs font-mono tabular-nums font-medium text-teal-700 hover:text-teal-900 bg-teal-50/80 hover:bg-teal-100/80 px-1.5 py-0.5 rounded border border-teal-200/70 transition-colors cursor-pointer"
              >
                <span>{record.mhNumber}</span>
                {isCopied ? (
                  <Check className="w-3 h-3 text-emerald-600" />
                ) : (
                  <Copy className="w-3 h-3 opacity-60" />
                )}
              </button>
              <span
                className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium border ${
                  record.sourceType === 'Renewal'
                    ? 'bg-indigo-50 text-indigo-700 border-indigo-200/80'
                    : 'bg-slate-100 text-slate-600 border-slate-200'
                }`}
              >
                {record.sourceType === 'Renewal' ? 'Renewal' : 'New Reg'}
              </span>
            </div>
          </div>
        </td>

        {/* Mobile, Taluka & From Source */}
        <td className="px-3 py-2.5 min-w-[180px]">
          <div className="flex flex-col gap-0.5 text-xs text-slate-600">
            <div className="flex items-center gap-1.5 font-mono tabular-nums text-slate-800">
              <Phone className="w-3 h-3 text-slate-400 shrink-0" />
              <span>{record.mobileNumber || '-'}</span>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
              <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
              <span className="truncate max-w-[130px]">{record.taluka || '-'}</span>
              {record.fromSource && (
                <>
                  <span className="text-slate-300">•</span>
                  <span className="truncate max-w-[100px] text-slate-600 font-medium">
                    {record.fromSource}
                  </span>
                </>
              )}
            </div>
          </div>
        </td>

        {/* भांडी */}
        <td className="px-3 py-2.5 text-center whitespace-nowrap">
          <div className="inline-flex flex-col items-center gap-0.5">
            <KitStatusPill
              kitGroup="bhandi"
              status={record.bhandiStatus}
              givenDate={record.bhandiGivenDate}
              givenBy={record.bhandiGivenBy}
              notEligibleReason={record.bhandiNotEligibleReason}
              isUpdating={updatingBhandi || updatingAll}
              isAdmin={isAdmin}
              compact
              onClick={() => onToggleKit(record, 'bhandi')}
            />
            {record.bhandiGivenDate && record.bhandiStatus === 'Given' && (
              <span className="text-[10px] font-mono tabular-nums text-slate-400">
                {record.bhandiGivenDate}
              </span>
            )}
          </div>
        </td>

        {/* पेटी + बॅग (Merged) */}
        <td className="px-3 py-2.5 text-center whitespace-nowrap">
          <div className="inline-flex flex-col items-center gap-0.5">
            <KitStatusPill
              kitGroup="peti_bag"
              status={petiBagStatus}
              givenDate={petiBagDate}
              givenBy={petiBagBy}
              notEligibleReason={petiBagReason}
              isUpdating={updatingPetiBag || updatingAll}
              isAdmin={isAdmin}
              compact
              onClick={() => onToggleKit(record, 'peti_bag')}
            />
            {petiBagDate && petiBagStatus === 'Given' && (
              <span className="text-[10px] font-mono tabular-nums text-slate-400">
                {petiBagDate}
              </span>
            )}
          </div>
        </td>

        {/* Quick Actions */}
        <td className="px-3 py-2.5 text-right whitespace-nowrap">
          <div className="inline-flex items-center justify-end gap-1.5">
            {hasPending && (
              <button
                type="button"
                onClick={() => onGiveAll(record)}
                disabled={updatingAll || updatingBhandi || updatingPetiBag}
                title="Mark all pending kits (भांडी व पेटी + बॅग) as Given in 1 click"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 disabled:cursor-wait"
              >
                {updatingAll ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Zap className="w-3.5 h-3.5" />
                )}
                <span>Give All</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onOpenQuickEdit(record)}
              title="Edit kit distribution details"
              className="p-1.5 rounded-lg text-slate-500 hover:text-teal-700 hover:bg-teal-50 border border-transparent hover:border-teal-200 transition-colors cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => onOpenNotEligible(record, 'all')}
              title="Mark Not Eligible"
              className="p-1.5 rounded-lg text-slate-500 hover:text-rose-700 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition-colors cursor-pointer"
            >
              <XCircle className="w-3.5 h-3.5" />
            </button>

            {isAdmin && hasRevertible && (
              <button
                type="button"
                onClick={() => onRevertAll(record)}
                disabled={updatingAll}
                title="Admin: Revert all kits back to Pending"
                className="p-1.5 rounded-lg text-slate-500 hover:text-amber-700 hover:bg-amber-50 border border-transparent hover:border-amber-200 transition-colors cursor-pointer disabled:opacity-50"
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          {latestDate && !hasPending && (
            <div className="text-[10px] font-mono tabular-nums text-slate-400 mt-0.5">
              Updated {latestDate}
            </div>
          )}
        </td>
      </tr>
    );
  }
);
MaterialTableRow.displayName = 'MaterialTableRow';

// Memoized Card Component (for Cards View and Mobile)
interface MaterialRecordCardProps {
  record: MaterialDistributionRecord;
  isAdmin: boolean;
  isCopied: boolean;
  updatingBhandi: boolean;
  updatingPetiBag: boolean;
  updatingAll: boolean;
  onToggleKit: (record: MaterialDistributionRecord, kitGroup: KitGroup) => void;
  onGiveAll: (record: MaterialDistributionRecord) => void;
  onOpenQuickEdit: (record: MaterialDistributionRecord) => void;
  onOpenNotEligible: (
    record: MaterialDistributionRecord,
    materialType: 'bhandi' | 'peti_bag' | 'all'
  ) => void;
  onRevertAll: (record: MaterialDistributionRecord) => void;
  onCopyMh: (mhNumber: string) => void;
}

const MaterialRecordCard: React.FC<MaterialRecordCardProps> = React.memo(
  ({
    record,
    isAdmin,
    isCopied,
    updatingBhandi,
    updatingPetiBag,
    updatingAll,
    onToggleKit,
    onGiveAll,
    onOpenQuickEdit,
    onOpenNotEligible,
    onRevertAll,
    onCopyMh,
  }) => {
    const petiBagStatus = getPetiBagStatus(record);
    const petiBagDate = getPetiBagGivenDate(record);
    const petiBagBy = getPetiBagGivenBy(record);
    const petiBagReason = getPetiBagNotEligibleReason(record);

    const hasPending =
      record.bhandiStatus === 'Pending' || petiBagStatus === 'Pending';

    const hasRevertible =
      record.bhandiStatus !== 'Pending' ||
      record.petiStatus !== 'Pending' ||
      record.bagStatus !== 'Pending';

    return (
      <div className="bg-white border border-slate-200 rounded-xl p-3.5 hover:border-slate-300 transition-colors flex flex-col justify-between gap-3">
        {/* Top info */}
        <div className="space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h4 className="text-sm font-bold text-slate-900 truncate">
                  {record.workerName || 'Unknown Worker'}
                </h4>
                {record.isLegacyRecord && (
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-100 text-amber-800 border border-amber-200 whitespace-nowrap">
                    जुनी नोंद
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                <button
                  type="button"
                  onClick={() => onCopyMh(record.mhNumber)}
                  className="inline-flex items-center gap-1 text-xs font-mono tabular-nums font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100 px-1.5 py-0.5 rounded border border-teal-200/80 cursor-pointer transition-colors"
                >
                  <span>{record.mhNumber}</span>
                  {isCopied ? (
                    <Check className="w-3 h-3 text-emerald-600" />
                  ) : (
                    <Copy className="w-3 h-3 opacity-60" />
                  )}
                </button>
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-medium border ${
                    record.sourceType === 'Renewal'
                      ? 'bg-indigo-50 text-indigo-700 border-indigo-200/80'
                      : 'bg-slate-100 text-slate-600 border-slate-200'
                  }`}
                >
                  {record.sourceType === 'Renewal' ? 'Renewal' : 'New Reg'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center flex-wrap gap-x-3 gap-y-1 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1 font-mono tabular-nums text-slate-700">
              <Phone className="w-3 h-3 text-slate-400" />
              {record.mobileNumber || '-'}
            </span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-3 h-3 text-slate-400" />
              {record.taluka || '-'}
            </span>
            {record.fromSource && (
              <span className="text-[11px] font-medium text-slate-500 truncate max-w-[140px]">
                From: {record.fromSource}
              </span>
            )}
          </div>
        </div>

        {/* Interactive 2-Kit Pills (भांडी & merged पेटी + बॅग) */}
        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
          <KitStatusPill
            kitGroup="bhandi"
            status={record.bhandiStatus}
            givenDate={record.bhandiGivenDate}
            givenBy={record.bhandiGivenBy}
            notEligibleReason={record.bhandiNotEligibleReason}
            isUpdating={updatingBhandi || updatingAll}
            isAdmin={isAdmin}
            onClick={() => onToggleKit(record, 'bhandi')}
          />
          <KitStatusPill
            kitGroup="peti_bag"
            status={petiBagStatus}
            givenDate={petiBagDate}
            givenBy={petiBagBy}
            notEligibleReason={petiBagReason}
            isUpdating={updatingPetiBag || updatingAll}
            isAdmin={isAdmin}
            onClick={() => onToggleKit(record, 'peti_bag')}
          />
        </div>

        {/* Card Footer Actions */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onOpenQuickEdit(record)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium text-slate-600 hover:text-teal-700 hover:bg-teal-50 transition-colors cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              Edit
            </button>
            <button
              type="button"
              onClick={() => onOpenNotEligible(record, 'all')}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium text-slate-600 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
            >
              <XCircle className="w-3.5 h-3.5" />
              N/E
            </button>
            {isAdmin && hasRevertible && (
              <button
                type="button"
                onClick={() => onRevertAll(record)}
                disabled={updatingAll}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium text-slate-600 hover:text-amber-700 hover:bg-amber-50 transition-colors cursor-pointer disabled:opacity-50"
              >
                <Undo2 className="w-3.5 h-3.5" />
                Revert
              </button>
            )}
          </div>

          {hasPending ? (
            <button
              type="button"
              onClick={() => onGiveAll(record)}
              disabled={updatingAll || updatingBhandi || updatingPetiBag}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              {updatingAll ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Zap className="w-3.5 h-3.5" />
              )}
              <span>Give All</span>
            </button>
          ) : (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
              <PackageCheck className="w-3.5 h-3.5" />
              Done
            </span>
          )}
        </div>
      </div>
    );
  }
);
MaterialRecordCard.displayName = 'MaterialRecordCard';

// Smart pagination page list builder
function buildPageNumbers(current: number, total: number): (number | 'ellipsis')[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages: (number | 'ellipsis')[] = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  if (start > 2) pages.push('ellipsis');
  for (let p = start; p <= end; p++) pages.push(p);
  if (end < total - 1) pages.push('ellipsis');
  pages.push(total);
  return pages;
}

export const MaterialDistributionModule: React.FC<MaterialDistributionModuleProps> = ({
  currentUser,
  onRefreshData,
}) => {
  const isAdmin = currentUser.role === 'admin';
  const defaultOperatorName = currentUser.name || currentUser.username || 'Staff';

  // Data & Inventory State
  const [records, setRecords] = useState<MaterialDistributionRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [inventory, setInventory] = useState<MaterialInventoryRecord[]>([
    { kitType: 'bhandi', kitName: 'भांडी (Cooking Utensils)', availableStock: 0, totalDistributed: 0 },
    { kitType: 'peti', kitName: 'पेटी (Trunk Box)', availableStock: 0, totalDistributed: 0 },
    { kitType: 'bag', kitName: 'बॅग (Safety Gear Bag)', availableStock: 0, totalDistributed: 0 },
  ]);

  // Per-item updating flags (prevents global lock & full-list re-renders)
  const [updatingKeys, setUpdatingKeys] = useState<Record<string, boolean>>({});
  const inFlightRef = useRef<Set<string>>(new Set());
  const recordsRef = useRef<MaterialDistributionRecord[]>([]);
  recordsRef.current = records;

  // Tabs & Filters
  const [activeTab, setActiveTab] = useState<TabType>('all');
  const [searchInput, setSearchInput] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [filtersOpen, setFiltersOpen] = useState<boolean>(false);
  const [selectedTaluka, setSelectedTaluka] = useState<string>('');
  const [selectedSourceType, setSelectedSourceType] = useState<string>('');
  const [fromSourceFilter, setFromSourceFilter] = useState<string>('');
  const [fromDate, setFromDate] = useState<string>('');
  const [toDate, setToDate] = useState<string>('');

  // View Mode (Table on desktop, Cards on mobile by default)
  const [viewMode, setViewMode] = useState<'table' | 'cards'>(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'cards' : 'table'
  );
  const [copiedMh, setCopiedMh] = useState<string>('');

  // Client-side Pagination
  const [pageSize, setPageSize] = useState<number>(25);
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Not Eligible Modal State
  const [notEligibleModalItem, setNotEligibleModalItem] = useState<{
    record: MaterialDistributionRecord;
    materialType: 'bhandi' | 'peti_bag' | 'all';
  } | null>(null);
  const [notEligibleReason, setNotEligibleReason] = useState<string>(
    'Not eligible for material'
  );
  const [customRemark, setCustomRemark] = useState<string>('');
  const [neUpdatedBy, setNeUpdatedBy] = useState<string>(defaultOperatorName);
  const [neUpdatedDate, setNeUpdatedDate] = useState<string>(() => getTodayIST());
  const [isSubmittingNe, setIsSubmittingNe] = useState<boolean>(false);

  // Quick Kit Entry Modal State (भांडी + merged पेटी + बॅग)
  const [customerModalOpen, setCustomerModalOpen] = useState<boolean>(false);
  const [selectedCustomer, setSelectedCustomer] =
    useState<MaterialDistributionRecord | null>(null);
  const [customerLookupQuery, setCustomerLookupQuery] = useState<string>('');
  const [formBhandi, setFormBhandi] = useState<boolean>(false);
  const [formPetiBag, setFormPetiBag] = useState<boolean>(false);
  const [formUpdatedBy, setFormUpdatedBy] = useState<string>(defaultOperatorName);
  const [formUpdatedDate, setFormUpdatedDate] = useState<string>(() => getTodayIST());
  const [formRemark, setFormRemark] = useState<string>('');
  const [formError, setFormError] = useState<string>('');
  const [submissionStatus, setSubmissionStatus] = useState<
    'idle' | 'saving' | 'submitted'
  >('idle');
  const [sessionProcessedCount, setSessionProcessedCount] = useState<number>(0);
  const lookupInputRef = useRef<HTMLInputElement>(null);

  // 200ms Debounce for Instant Search
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim().toLowerCase());
    }, 200);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  // Auto-reset to page 1 when any tab, search, filter, or page size changes
  useEffect(() => {
    setCurrentPage(1);
  }, [
    activeTab,
    debouncedSearch,
    selectedTaluka,
    selectedSourceType,
    fromSourceFilter,
    fromDate,
    toDate,
    pageSize,
  ]);

  const getAuthHeaders = useCallback(
    (includeJsonContentType = false): Record<string, string> => {
      const headers: Record<string, string> = {};
      if (includeJsonContentType) {
        headers['Content-Type'] = 'application/json';
      }
      const jwtToken = sessionStorage.getItem('om_eseva_token');
      if (jwtToken) {
        headers['Authorization'] = `Bearer ${jwtToken}`;
      }
      if (currentUser) {
        headers['x-user-id'] = currentUser.id;
        headers['x-user-username'] = currentUser.username;
        headers['x-user-role'] = currentUser.role;
      }
      return headers;
    },
    [currentUser]
  );

  const fetchInventory = useCallback(async () => {
    try {
      const res = await fetch('/api/material-inventory', {
        headers: getAuthHeaders(),
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          setInventory(data);
        }
      }
    } catch {
      // silent fallback
    }
  }, [getAuthHeaders]);

  const fetchRecords = useCallback(
    async (isManualRefresh = false, silent = false) => {
      if (!silent) {
        if (isManualRefresh) {
          setRefreshing(true);
        } else {
          setLoading(true);
        }
      }
      try {
        const res = await fetch('/api/material-distributions', {
          headers: getAuthHeaders(),
        });
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData?.error || 'Failed to load material distribution data');
        }
        const data = await res.json();
        if (Array.isArray(data)) {
          setRecords(data);
        }
        if (isManualRefresh && !silent) {
          toast.success('Material distribution list refreshed');
        }
      } catch (err: any) {
        if (!silent) {
          toast.error(err?.message || 'Error loading material distribution data');
        }
      } finally {
        if (!silent) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [getAuthHeaders]
  );

  useEffect(() => {
    fetchRecords(false);
    fetchInventory();
  }, [fetchRecords, fetchInventory]);

  useLiveSync(
    ['material-distributions', 'material-inventory', 'registrations', 'renewals'],
    async () => {
      await Promise.all([fetchRecords(false, true), fetchInventory()]);
    }
  );

  const handleRefreshAll = useCallback(() => {
    fetchRecords(true);
    fetchInventory();
    onRefreshData?.();
  }, [fetchRecords, fetchInventory, onRefreshData]);

  // Helper to manage per-key updating state
  const setUpdatingKey = useCallback((key: string, active: boolean) => {
    setUpdatingKeys((prev) => {
      if (active) {
        if (prev[key]) return prev;
        return { ...prev, [key]: true };
      }
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }, []);

  // Stock Map (merged Peti + Bag stock = min of peti & bag available stock)
  const stockSummary = useMemo(() => {
    const byType = (t: 'bhandi' | 'peti' | 'bag') =>
      inventory.find((i) => i.kitType === t) || {
        kitType: t,
        kitName: t,
        availableStock: 0,
        totalDistributed: 0,
      };
    const bhandi = byType('bhandi');
    const peti = byType('peti');
    const bag = byType('bag');
    return {
      bhandi,
      peti,
      bag,
      petiBagStock: Math.min(peti.availableStock, bag.availableStock),
      petiBagDistributed: Math.max(peti.totalDistributed, bag.totalDistributed),
    };
  }, [inventory]);

  // Single-pass tab counts (fast O(N) memo)
  const tabCounts = useMemo(() => {
    let bhandiPending = 0;
    let petiBagPending = 0;
    let given = 0;
    let notEligible = 0;
    let legacy = 0;

    for (let i = 0; i < records.length; i++) {
      const r = records[i];
      if (r.bhandiStatus === 'Pending') bhandiPending++;
      if (getPetiBagStatus(r) === 'Pending') petiBagPending++;
      if (
        r.bhandiStatus === 'Given' ||
        r.petiStatus === 'Given' ||
        r.bagStatus === 'Given'
      ) {
        given++;
      }
      if (
        r.bhandiStatus === 'Not Eligible' ||
        r.petiStatus === 'Not Eligible' ||
        r.bagStatus === 'Not Eligible'
      ) {
        notEligible++;
      }
      if (r.isLegacyRecord) legacy++;
    }

    return {
      all: records.length,
      bhandi_pending: bhandiPending,
      peti_bag_pending: petiBagPending,
      given,
      not_eligible: notEligible,
      legacy_unverified: legacy,
    };
  }, [records]);

  // Unique Talukas
  const uniqueTalukas = useMemo(() => {
    const set = new Set<string>();
    for (const r of records) {
      if (r.taluka && r.taluka.trim()) set.add(r.taluka.trim());
    }
    return Array.from(set).sort();
  }, [records]);

  // Active Filter Count (drawer filters only)
  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (selectedTaluka) count++;
    if (selectedSourceType) count++;
    if (fromSourceFilter.trim()) count++;
    if (fromDate) count++;
    if (toDate) count++;
    return count;
  }, [selectedTaluka, selectedSourceType, fromSourceFilter, fromDate, toDate]);

  const handleResetFilters = useCallback(() => {
    setSelectedTaluka('');
    setSelectedSourceType('');
    setFromSourceFilter('');
    setFromDate('');
    setToDate('');
  }, []);

  // Filtered Records
  const filteredRecords = useMemo(() => {
    const targetFrom = fromSourceFilter.trim().toLowerCase();

    return records.filter((r) => {
      // 1. Tab filter
      if (activeTab === 'bhandi_pending' && r.bhandiStatus !== 'Pending') return false;
      if (activeTab === 'peti_bag_pending' && getPetiBagStatus(r) !== 'Pending') {
        return false;
      }
      if (activeTab === 'legacy_unverified' && !r.isLegacyRecord) return false;
      if (
        activeTab === 'given' &&
        r.bhandiStatus !== 'Given' &&
        r.petiStatus !== 'Given' &&
        r.bagStatus !== 'Given'
      ) {
        return false;
      }
      if (
        activeTab === 'not_eligible' &&
        r.bhandiStatus !== 'Not Eligible' &&
        r.petiStatus !== 'Not Eligible' &&
        r.bagStatus !== 'Not Eligible'
      ) {
        return false;
      }

      // 2. Drawer filters
      if (selectedTaluka && (r.taluka || '').trim() !== selectedTaluka) return false;
      if (selectedSourceType && r.sourceType !== selectedSourceType) return false;

      if (targetFrom) {
        const recordFrom = (r.fromSource || 'OFFICE').trim().toLowerCase();
        if (!recordFrom.includes(targetFrom)) return false;
      }

      if (fromDate || toDate) {
        const recordDate =
          r.bhandiGivenDate ||
          r.petiGivenDate ||
          r.bagGivenDate ||
          (r.legacyVerifiedAt
            ? r.legacyVerifiedAt.split('T')[0]
            : r.createdAt
            ? r.createdAt.split('T')[0]
            : '');
        if (fromDate && recordDate && recordDate < fromDate) return false;
        if (toDate && recordDate && recordDate > toDate) return false;
      }

      // 3. Debounced instant search across Name, MH, Mobile, Taluka, From Name
      if (debouncedSearch) {
        const match =
          (r.workerName || '').toLowerCase().includes(debouncedSearch) ||
          (r.mhNumber || '').toLowerCase().includes(debouncedSearch) ||
          (r.mobileNumber || '').toLowerCase().includes(debouncedSearch) ||
          (r.taluka || '').toLowerCase().includes(debouncedSearch) ||
          (r.fromSource || 'OFFICE').toLowerCase().includes(debouncedSearch);
        if (!match) return false;
      }

      return true;
    });
  }, [
    records,
    activeTab,
    selectedTaluka,
    selectedSourceType,
    fromSourceFilter,
    fromDate,
    toDate,
    debouncedSearch,
  ]);

  // Pagination math
  const totalFiltered = filteredRecords.length;
  const totalPages = Math.max(1, Math.ceil(totalFiltered / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalFiltered);

  const paginatedRecords = useMemo(
    () => filteredRecords.slice(startIndex, endIndex),
    [filteredRecords, startIndex, endIndex]
  );

  const pageNumbers = useMemo(
    () => buildPageNumbers(safePage, totalPages),
    [safePage, totalPages]
  );

  // Copy MH Number handler
  const handleCopyMh = useCallback((mhNumber: string) => {
    if (!mhNumber) return;
    navigator.clipboard?.writeText(mhNumber).catch(() => {});
    setCopiedMh(mhNumber);
    toast.info(`Copied ${mhNumber}`);
    window.setTimeout(() => {
      setCopiedMh((prev) => (prev === mhNumber ? '' : prev));
    }, 1400);
  }, []);

  // 1-Click Toggle Kit Group Status (भांडी or merged पेटी + बॅग)
  const handleToggleKitStatus = useCallback(
    async (record: MaterialDistributionRecord, kitGroup: KitGroup) => {
      const currentStatus: MaterialStatus =
        kitGroup === 'bhandi' ? record.bhandiStatus : getPetiBagStatus(record);

      // Non-admin cannot revert Given or Not Eligible
      if (currentStatus === 'Given' && !isAdmin) {
        toast.info(
          `${KIT_META[kitGroup].marathi} already marked Given. Only Admin can revert to Pending.`
        );
        return;
      }
      if (currentStatus === 'Not Eligible' && !isAdmin) {
        const reason =
          kitGroup === 'bhandi'
            ? record.bhandiNotEligibleReason
            : getPetiBagNotEligibleReason(record);
        toast.info(
          `${KIT_META[kitGroup].marathi} is Not Eligible${reason ? `: ${reason}` : ''}`
        );
        return;
      }

      const key = `${record.id}:${kitGroup}`;
      const allKey = `${record.id}:all`;
      if (inFlightRef.current.has(key) || inFlightRef.current.has(allKey)) return;

      const targetStatus: 'Pending' | 'Given' =
        currentStatus === 'Pending' ? 'Given' : 'Pending';
      const todayStr = getTodayIST();
      const previousRecord = record;

      inFlightRef.current.add(key);
      setUpdatingKey(key, true);

      // Optimistic update (only this record)
      setRecords((prev) =>
        prev.map((r) => {
          if (r.id !== record.id) return r;
          if (kitGroup === 'bhandi') {
            return targetStatus === 'Given'
              ? {
                  ...r,
                  bhandiStatus: 'Given',
                  bhandiGivenDate: todayStr,
                  bhandiGivenBy: defaultOperatorName,
                  bhandiNotEligibleReason: undefined,
                }
              : {
                  ...r,
                  bhandiStatus: 'Pending',
                  bhandiGivenDate: undefined,
                  bhandiGivenBy: undefined,
                  bhandiNotEligibleReason: undefined,
                };
          }
          // Merged peti + bag update
          return targetStatus === 'Given'
            ? {
                ...r,
                petiStatus: 'Given',
                petiGivenDate: todayStr,
                petiGivenBy: defaultOperatorName,
                petiNotEligibleReason: undefined,
                bagStatus: 'Given',
                bagGivenDate: todayStr,
                bagGivenBy: defaultOperatorName,
                bagNotEligibleReason: undefined,
              }
            : {
                ...r,
                petiStatus: 'Pending',
                petiGivenDate: undefined,
                petiGivenBy: undefined,
                petiNotEligibleReason: undefined,
                bagStatus: 'Pending',
                bagGivenDate: undefined,
                bagGivenBy: undefined,
                bagNotEligibleReason: undefined,
              };
        })
      );

      try {
        const res = await fetch(`/api/material-distributions/${record.id}/status`, {
          method: 'PUT',
          headers: getAuthHeaders(true),
          body: JSON.stringify({
            materialType: kitGroup,
            newStatus: targetStatus,
            updatedBy: defaultOperatorName,
            updatedDate: todayStr,
            ...(targetStatus === 'Pending'
              ? { reason: 'Reverted back to Pending by Admin' }
              : {}),
          }),
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData?.error || 'Failed to update material status');
        }

        const resData = await res.json();
        const { inventory: updatedInventory, ...updatedRecord } = resData;

        if (updatedRecord && updatedRecord.id) {
          setRecords((prev) =>
            prev.map((r) =>
              r.id === updatedRecord.id
                ? (updatedRecord as MaterialDistributionRecord)
                : r
            )
          );
        }
        if (Array.isArray(updatedInventory)) {
          setInventory(updatedInventory);
        } else {
          fetchInventory();
        }

        toast.success(
          targetStatus === 'Given'
            ? `${KIT_META[kitGroup].marathi} marked Given — ${record.workerName}`
            : `${KIT_META[kitGroup].marathi} reverted to Pending — ${record.workerName}`
        );
      } catch (err: any) {
        setRecords((prev) =>
          prev.map((r) => (r.id === previousRecord.id ? previousRecord : r))
        );
        toast.error(err?.message || 'Could not update kit status');
      } finally {
        inFlightRef.current.delete(key);
        setUpdatingKey(key, false);
      }
    },
    [isAdmin, defaultOperatorName, getAuthHeaders, fetchInventory, setUpdatingKey]
  );

  // 1-Click "Give All" Pending Kits in a single /customer-submit call
  const handleGiveAllPending = useCallback(
    async (record: MaterialDistributionRecord) => {
      const allKey = `${record.id}:all`;
      if (
        inFlightRef.current.has(allKey) ||
        inFlightRef.current.has(`${record.id}:bhandi`) ||
        inFlightRef.current.has(`${record.id}:peti_bag`)
      ) {
        return;
      }

      const nextBhandi: MaterialStatus =
        record.bhandiStatus === 'Pending' ? 'Given' : record.bhandiStatus;
      const petiBagCurr = getPetiBagStatus(record);
      const nextPeti: MaterialStatus =
        petiBagCurr === 'Pending' ? 'Given' : record.petiStatus;
      const nextBag: MaterialStatus =
        petiBagCurr === 'Pending' ? 'Given' : record.bagStatus;

      if (
        nextBhandi === record.bhandiStatus &&
        nextPeti === record.petiStatus &&
        nextBag === record.bagStatus
      ) {
        return;
      }

      const todayStr = getTodayIST();
      const previousRecord = record;
      const submissionId = `giveall_${record.id}_${Date.now()}_${Math.random()
        .toString(36)
        .substring(2, 7)}`;

      inFlightRef.current.add(allKey);
      setUpdatingKey(allKey, true);

      // Optimistic update
      setRecords((prev) =>
        prev.map((r) => {
          if (r.id !== record.id) return r;
          return {
            ...r,
            bhandiStatus: nextBhandi,
            bhandiGivenDate:
              r.bhandiStatus === 'Pending' ? todayStr : r.bhandiGivenDate,
            bhandiGivenBy:
              r.bhandiStatus === 'Pending' ? defaultOperatorName : r.bhandiGivenBy,
            petiStatus: nextPeti,
            petiGivenDate:
              nextPeti === 'Given' && r.petiStatus !== 'Given'
                ? todayStr
                : r.petiGivenDate,
            petiGivenBy:
              nextPeti === 'Given' && r.petiStatus !== 'Given'
                ? defaultOperatorName
                : r.petiGivenBy,
            bagStatus: nextBag,
            bagGivenDate:
              nextBag === 'Given' && r.bagStatus !== 'Given'
                ? todayStr
                : r.bagGivenDate,
            bagGivenBy:
              nextBag === 'Given' && r.bagStatus !== 'Given'
                ? defaultOperatorName
                : r.bagGivenBy,
          };
        })
      );

      try {
        const res = await fetch('/api/material-distributions/customer-submit', {
          method: 'POST',
          headers: getAuthHeaders(true),
          body: JSON.stringify({
            mhNumber: record.mhNumber,
            workerName: record.workerName,
            mobileNumber: record.mobileNumber || '',
            taluka: record.taluka || '',
            sourceType: record.sourceType || 'Registration',
            fromSource: record.fromSource || '',
            bhandiStatus: nextBhandi,
            petiStatus: nextPeti,
            bagStatus: nextBag,
            updatedBy: defaultOperatorName,
            updatedDate: todayStr,
            isLegacyVerification: Boolean(record.isLegacyRecord),
            bhandiReason: record.bhandiNotEligibleReason || '',
            petiReason: record.petiNotEligibleReason || '',
            bagReason: record.bagNotEligibleReason || '',
            submissionId,
          }),
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData?.error || 'Failed to mark pending kits as Given');
        }

        const resData = await res.json();
        const updatedRecord: MaterialDistributionRecord | undefined = resData.record;
        if (updatedRecord && updatedRecord.id) {
          setRecords((prev) =>
            prev.map((r) =>
              r.id === updatedRecord.id || r.mhNumber === updatedRecord.mhNumber
                ? updatedRecord
                : r
            )
          );
        }
        if (Array.isArray(resData.inventory)) {
          setInventory(resData.inventory);
        } else {
          fetchInventory();
        }

        toast.success(`All pending kits marked Given — ${record.workerName}`);
      } catch (err: any) {
        setRecords((prev) =>
          prev.map((r) => (r.id === previousRecord.id ? previousRecord : r))
        );
        toast.error(err?.message || 'Error marking all kits as Given');
      } finally {
        inFlightRef.current.delete(allKey);
        setUpdatingKey(allKey, false);
      }
    },
    [defaultOperatorName, getAuthHeaders, fetchInventory, setUpdatingKey]
  );

  // Admin Revert All Kits back to Pending
  const handleRevertAllToPending = useCallback(
    async (record: MaterialDistributionRecord) => {
      if (!isAdmin) {
        toast.warning('Only Admin can revert status back to Pending.');
        return;
      }

      const allKey = `${record.id}:all`;
      if (inFlightRef.current.has(allKey)) return;

      const previousRecord = record;
      const todayStr = getTodayIST();

      inFlightRef.current.add(allKey);
      setUpdatingKey(allKey, true);

      setRecords((prev) =>
        prev.map((r) => {
          if (r.id !== record.id) return r;
          return {
            ...r,
            bhandiStatus: 'Pending',
            bhandiGivenDate: undefined,
            bhandiGivenBy: undefined,
            bhandiNotEligibleReason: undefined,
            petiStatus: 'Pending',
            petiGivenDate: undefined,
            petiGivenBy: undefined,
            petiNotEligibleReason: undefined,
            bagStatus: 'Pending',
            bagGivenDate: undefined,
            bagGivenBy: undefined,
            bagNotEligibleReason: undefined,
          };
        })
      );

      try {
        const res = await fetch(`/api/material-distributions/${record.id}/status`, {
          method: 'PUT',
          headers: getAuthHeaders(true),
          body: JSON.stringify({
            materialType: 'all',
            newStatus: 'Pending',
            updatedBy: defaultOperatorName,
            updatedDate: todayStr,
            reason: 'Reverted back to Pending by Admin',
          }),
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData?.error || 'Failed to revert status');
        }

        const resData = await res.json();
        const { inventory: updatedInventory, ...updatedRecord } = resData;
        if (updatedRecord && updatedRecord.id) {
          setRecords((prev) =>
            prev.map((r) =>
              r.id === updatedRecord.id
                ? (updatedRecord as MaterialDistributionRecord)
                : r
            )
          );
        }
        if (Array.isArray(updatedInventory)) {
          setInventory(updatedInventory);
        } else {
          fetchInventory();
        }

        toast.success(`Reverted all kits to Pending — ${record.workerName}`);
      } catch (err: any) {
        setRecords((prev) =>
          prev.map((r) => (r.id === previousRecord.id ? previousRecord : r))
        );
        toast.error(err?.message || 'Error reverting status to Pending');
      } finally {
        inFlightRef.current.delete(allKey);
        setUpdatingKey(allKey, false);
      }
    },
    [isAdmin, defaultOperatorName, getAuthHeaders, fetchInventory, setUpdatingKey]
  );

  // Open Not Eligible Modal
  const openNotEligibleModal = useCallback(
    (
      record: MaterialDistributionRecord,
      materialType: 'bhandi' | 'peti_bag' | 'all'
    ) => {
      setNotEligibleModalItem({ record, materialType });
      setNotEligibleReason('Not eligible for material');
      setCustomRemark('');
      setNeUpdatedBy(defaultOperatorName);
      setNeUpdatedDate(getTodayIST());
    },
    [defaultOperatorName]
  );

  const handleConfirmNotEligible = async () => {
    if (!notEligibleModalItem || isSubmittingNe) return;

    if (notEligibleReason === 'Other' && !customRemark.trim()) {
      toast.warning('Please enter a remark when selecting "Other".');
      return;
    }

    const finalReason =
      notEligibleReason === 'Other'
        ? `Other: ${customRemark.trim()}`
        : notEligibleReason;

    const targetRecord = notEligibleModalItem.record;
    const matType = notEligibleModalItem.materialType;
    const previousRecord = targetRecord;

    setIsSubmittingNe(true);

    // Optimistic update
    setRecords((prev) =>
      prev.map((r) => {
        if (r.id !== targetRecord.id) return r;
        const updated = { ...r };
        if (matType === 'all' || matType === 'bhandi') {
          updated.bhandiStatus = 'Not Eligible';
          updated.bhandiNotEligibleReason = finalReason;
        }
        if (matType === 'all' || matType === 'peti_bag') {
          updated.petiStatus = 'Not Eligible';
          updated.petiNotEligibleReason = finalReason;
          updated.bagStatus = 'Not Eligible';
          updated.bagNotEligibleReason = finalReason;
        }
        return updated;
      })
    );

    try {
      const res = await fetch(
        `/api/material-distributions/${targetRecord.id}/status`,
        {
          method: 'PUT',
          headers: getAuthHeaders(true),
          body: JSON.stringify({
            materialType: matType,
            newStatus: 'Not Eligible',
            updatedBy: neUpdatedBy,
            updatedDate: neUpdatedDate,
            reason: finalReason,
          }),
        }
      );

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData?.error || 'Failed to update eligibility status');
      }

      const resData = await res.json();
      const { inventory: updatedInventory, ...updatedRecord } = resData;
      if (updatedRecord && updatedRecord.id) {
        setRecords((prev) =>
          prev.map((r) =>
            r.id === updatedRecord.id
              ? (updatedRecord as MaterialDistributionRecord)
              : r
          )
        );
      }
      if (Array.isArray(updatedInventory)) {
        setInventory(updatedInventory);
      } else {
        fetchInventory();
      }

      toast.success(`${targetRecord.workerName} marked as Not Eligible`);
      setNotEligibleModalItem(null);
    } catch (err: any) {
      setRecords((prev) =>
        prev.map((r) => (r.id === previousRecord.id ? previousRecord : r))
      );
      toast.error(err?.message || 'Error updating eligibility status');
    } finally {
      setIsSubmittingNe(false);
    }
  };

  // Open Quick Kit Entry Modal
  const openCustomerDistributionModal = useCallback(
    (record?: MaterialDistributionRecord) => {
      if (record) {
        setSelectedCustomer(record);
        setCustomerLookupQuery(record.mhNumber);
        setFormBhandi(record.bhandiStatus === 'Given');
        setFormPetiBag(getPetiBagStatus(record) === 'Given');
      } else {
        setSelectedCustomer(null);
        setCustomerLookupQuery('');
        setFormBhandi(false);
        setFormPetiBag(false);
      }
      setFormUpdatedBy(defaultOperatorName);
      setFormUpdatedDate(getTodayIST());
      setFormRemark('');
      setFormError('');
      setSubmissionStatus('idle');
      setSessionProcessedCount(0);
      setCustomerModalOpen(true);

      window.setTimeout(() => {
        lookupInputRef.current?.focus();
      }, 60);
    },
    [defaultOperatorName]
  );

  // Select a worker inside Quick Kit Entry & auto-fill existing kit statuses
  const selectWorkerForQuickEntry = useCallback(
    (worker: MaterialDistributionRecord) => {
      setSelectedCustomer(worker);
      setCustomerLookupQuery(worker.mhNumber);
      setFormBhandi(worker.bhandiStatus === 'Given');
      setFormPetiBag(getPetiBagStatus(worker) === 'Given');
      setFormError('');
    },
    []
  );

  // Fast live lookup matches inside Quick Kit Entry modal (MH Number / Mobile / Worker Name)
  const lookupSuggestions = useMemo(() => {
    const q = customerLookupQuery.trim().toLowerCase();
    if (!q || (selectedCustomer && selectedCustomer.mhNumber.toLowerCase() === q)) {
      return [];
    }
    const matches: MaterialDistributionRecord[] = [];
    for (let i = 0; i < records.length; i++) {
      const r = records[i];
      if (
        (r.mhNumber || '').toLowerCase().includes(q) ||
        (r.mobileNumber || '').toLowerCase().includes(q) ||
        (r.workerName || '').toLowerCase().includes(q)
      ) {
        matches.push(r);
        if (matches.length >= 6) break;
      }
    }
    return matches;
  }, [customerLookupQuery, records, selectedCustomer]);

  // Handle typing in Quick Kit Entry lookup (auto-match exact MH or 10-digit Mobile)
  const handleLookupQueryChange = (val: string) => {
    setCustomerLookupQuery(val);
    setFormError('');

    const normalized = val.trim().toLowerCase();
    if (!normalized) {
      setSelectedCustomer(null);
      setFormBhandi(false);
      setFormPetiBag(false);
      return;
    }

    if (
      selectedCustomer &&
      selectedCustomer.mhNumber.toLowerCase() !== normalized &&
      (selectedCustomer.mobileNumber || '').toLowerCase() !== normalized
    ) {
      setSelectedCustomer(null);
    }

    const exactMatch = recordsRef.current.find(
      (r) =>
        (r.mhNumber || '').trim().toLowerCase() === normalized ||
        (normalized.length >= 10 &&
          (r.mobileNumber || '').replace(/\D/g, '') ===
            normalized.replace(/\D/g, ''))
    );

    if (exactMatch) {
      setSelectedCustomer(exactMatch);
      setFormBhandi(exactMatch.bhandiStatus === 'Given');
      setFormPetiBag(getPetiBagStatus(exactMatch) === 'Given');
    }
  };

  // Submit Quick Kit Entry (supports Save & Close AND Save & Next)
  const submitQuickKitEntry = async (mode: 'close' | 'next') => {
    if (submissionStatus === 'saving' || submissionStatus === 'submitted') return;

    const targetMh = (selectedCustomer?.mhNumber || customerLookupQuery)
      .trim()
      .toUpperCase();
    if (!targetMh) {
      setFormError('कृपया वैध MH नंबर किंवा मोबाईल नंबर टाका (Enter valid MH Number or select worker)');
      lookupInputRef.current?.focus();
      return;
    }

    setSubmissionStatus('saving');
    setFormError('');

    const submissionId = `sub_${Date.now()}_${Math.random()
      .toString(36)
      .substring(2, 8)}`;

    const nextBhandiStatus: MaterialStatus = formBhandi
      ? 'Given'
      : selectedCustomer?.bhandiStatus === 'Not Eligible'
      ? 'Not Eligible'
      : 'Pending';

    const existingPetiBag = selectedCustomer
      ? getPetiBagStatus(selectedCustomer)
      : 'Pending';
    const nextPetiBagStatus: MaterialStatus = formPetiBag
      ? 'Given'
      : existingPetiBag === 'Not Eligible'
      ? 'Not Eligible'
      : 'Pending';

    try {
      const res = await fetch('/api/material-distributions/customer-submit', {
        method: 'POST',
        headers: getAuthHeaders(true),
        body: JSON.stringify({
          mhNumber: targetMh,
          workerName: selectedCustomer?.workerName || targetMh,
          mobileNumber: selectedCustomer?.mobileNumber || '',
          taluka: selectedCustomer?.taluka || '',
          sourceType: selectedCustomer?.sourceType || 'Registration',
          fromSource: selectedCustomer?.fromSource || '',
          bhandiStatus: nextBhandiStatus,
          petiStatus: nextPetiBagStatus,
          bagStatus: nextPetiBagStatus,
          updatedBy: formUpdatedBy,
          updatedDate: formUpdatedDate,
          isLegacyVerification: Boolean(selectedCustomer?.isLegacyRecord),
          bhandiReason: formRemark,
          petiReason: formRemark,
          bagReason: formRemark,
          submissionId,
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData?.error || 'Failed to save kit distribution');
      }

      const resData = await res.json();
      const updatedRecord: MaterialDistributionRecord | undefined = resData.record;

      if (updatedRecord && updatedRecord.id) {
        setRecords((prev) => {
          const idx = prev.findIndex(
            (r) => r.mhNumber === updatedRecord.mhNumber || r.id === updatedRecord.id
          );
          if (idx >= 0) {
            const next = [...prev];
            next[idx] = updatedRecord;
            return next;
          }
          return [updatedRecord, ...prev];
        });
      }

      if (Array.isArray(resData.inventory)) {
        setInventory(resData.inventory);
      } else {
        fetchInventory();
      }

      toast.success(
        `Saved kit distribution for ${selectedCustomer?.workerName || targetMh} (${targetMh})`
      );

      if (mode === 'next') {
        setSessionProcessedCount((c) => c + 1);
        setSelectedCustomer(null);
        setCustomerLookupQuery('');
        setFormBhandi(false);
        setFormPetiBag(false);
        setFormRemark('');
        setSubmissionStatus('idle');
        window.setTimeout(() => {
          lookupInputRef.current?.focus();
        }, 40);
      } else {
        setSubmissionStatus('submitted');
        window.setTimeout(() => {
          setCustomerModalOpen(false);
          setSubmissionStatus('idle');
        }, 650);
      }
    } catch (err: any) {
      setSubmissionStatus('idle');
      const msg = err?.message || 'Error occurred while saving distribution.';
      setFormError(msg);
      toast.error(msg);
    }
  };

  // Export Currently Filtered Records to Excel
  const handleExportExcel = useCallback(() => {
    if (filteredRecords.length === 0) {
      toast.warning('No records match the current filters to export.');
      return;
    }

    const getGivenDateStr = (r: MaterialDistributionRecord) => {
      const pbDate = getPetiBagGivenDate(r);
      if (activeTab === 'bhandi_pending') return r.bhandiGivenDate || '-';
      if (activeTab === 'peti_bag_pending') return pbDate || '-';
      const parts: string[] = [];
      if (r.bhandiGivenDate) parts.push(`भांडी: ${r.bhandiGivenDate}`);
      if (pbDate) parts.push(`पेटी + बॅग: ${pbDate}`);
      return parts.length > 0 ? parts.join(' | ') : '-';
    };

    const getGivenByStr = (r: MaterialDistributionRecord) => {
      const pbBy = getPetiBagGivenBy(r);
      if (activeTab === 'bhandi_pending') return r.bhandiGivenBy || '-';
      if (activeTab === 'peti_bag_pending') return pbBy || '-';
      const parts: string[] = [];
      if (r.bhandiGivenBy) parts.push(`भांडी: ${r.bhandiGivenBy}`);
      if (pbBy) parts.push(`पेटी + बॅग: ${pbBy}`);
      return parts.length > 0 ? parts.join(' | ') : '-';
    };

    const excelData = filteredRecords.map((r) => ({
      'Full Name': r.workerName,
      'MH Number': r.mhNumber,
      'Mobile Number': r.mobileNumber,
      Taluka: r.taluka || '-',
      'From Name': r.fromSource || 'OFFICE',
      'Source Type': r.sourceType || 'Registration',
      'भांडी Status': r.bhandiStatus,
      'पेटी + बॅग Status': getPetiBagStatus(r),
      'Legacy Record': r.isLegacyRecord ? 'Yes (जुनी नोंद)' : 'No',
      'Given Date': getGivenDateStr(r),
      'Given By': getGivenByStr(r),
    }));

    const worksheet = XLSX.utils.json_to_sheet(excelData);
    const workbook = XLSX.utils.book_new();

    const sheetTitleMap: Record<TabType, string> = {
      all: 'Material_Distribution_All',
      bhandi_pending: 'Bhandi_Pending',
      peti_bag_pending: 'Peti_Bag_Pending',
      given: 'Given_List',
      not_eligible: 'Not_Eligible',
      legacy_unverified: 'Legacy_Unverified',
    };

    const sheetName = sheetTitleMap[activeTab] || 'Material_Distribution';
    XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);

    const dateStr = getTodayIST();
    XLSX.writeFile(workbook, `Material_Distribution_${sheetName}_${dateStr}.xlsx`);
    toast.success(`Exported ${filteredRecords.length} records to Excel`);
  }, [filteredRecords, activeTab]);

  const tabs: Array<{ id: TabType; label: string; count: number; accent: string }> = [
    { id: 'all', label: 'All', count: tabCounts.all, accent: 'bg-slate-900 text-white' },
    {
      id: 'bhandi_pending',
      label: 'भांडी Pending',
      count: tabCounts.bhandi_pending,
      accent: 'bg-teal-600 text-white',
    },
    {
      id: 'peti_bag_pending',
      label: 'पेटी + बॅग Pending',
      count: tabCounts.peti_bag_pending,
      accent: 'bg-indigo-600 text-white',
    },
    {
      id: 'given',
      label: 'Given',
      count: tabCounts.given,
      accent: 'bg-emerald-600 text-white',
    },
    {
      id: 'not_eligible',
      label: 'Not Eligible',
      count: tabCounts.not_eligible,
      accent: 'bg-rose-600 text-white',
    },
    {
      id: 'legacy_unverified',
      label: 'Legacy',
      count: tabCounts.legacy_unverified,
      accent: 'bg-amber-700 text-white',
    },
  ];

  const stockItems: Array<{
    kitGroup: KitGroup;
    label: string;
    stock: number;
    tooltip: string;
  }> = [
    {
      kitGroup: 'bhandi',
      label: 'भांडी',
      stock: stockSummary.bhandi.availableStock,
      tooltip: `भांडी Available Stock: ${stockSummary.bhandi.availableStock} | Distributed: ${stockSummary.bhandi.totalDistributed}`,
    },
    {
      kitGroup: 'peti_bag',
      label: 'पेटी + बॅग',
      stock: stockSummary.petiBagStock,
      tooltip: `पेटी Stock: ${stockSummary.peti.availableStock} | बॅग Stock: ${stockSummary.bag.availableStock} | Distributed: ${stockSummary.petiBagDistributed}`,
    },
  ];

  return (
    <div className="space-y-3.5 pb-6">
      {/* 1. COMPACT SAAS HEADER BAR */}
      <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        {/* Left: Module Title + Total Filtered Count Badge */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-teal-600 text-white flex items-center justify-center shrink-0">
            <Boxes className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight truncate">
                Material Distribution
              </h1>
              <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-mono tabular-nums font-semibold bg-slate-100 text-slate-700 border border-slate-200 whitespace-nowrap">
                {totalFiltered.toLocaleString()}
                {totalFiltered !== records.length ? ` / ${records.length.toLocaleString()}` : ''}
              </span>
            </div>
            <p className="text-xs text-slate-500 truncate">
              भांडी व पेटी + बॅग किट वाटप व साठा नियंत्रण
            </p>
          </div>
        </div>

        {/* Center/Right: Live Stock Pills + Action Buttons */}
        <div className="flex items-center flex-wrap gap-2">
          {/* Compact Live Inventory Stock Pills */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {stockItems.map((item) => {
              const tone = getStockTone(item.stock);
              return (
                <div
                  key={item.kitGroup}
                  title={item.tooltip}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap ${tone.pill}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${tone.dot}`} />
                  <span className="font-semibold">{item.label}</span>
                  <span className="font-mono tabular-nums font-bold">
                    {item.stock.toLocaleString()}
                  </span>
                  {tone.label && (
                    <span
                      className={`px-1 py-0.2 rounded text-[9px] font-bold uppercase tracking-wide ${tone.badge}`}
                    >
                      {tone.label}
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          <div className="hidden sm:block h-6 w-px bg-slate-200 mx-0.5" />

          {/* Primary & Secondary Actions */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => openCustomerDistributionModal()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-teal-600 hover:bg-teal-700 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Quick Kit Entry</span>
            </button>

            <button
              type="button"
              onClick={handleExportExcel}
              disabled={filteredRecords.length === 0}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <Download className="w-3.5 h-3.5 text-emerald-600" />
              <span className="hidden sm:inline">Export Excel</span>
              <span className="sm:hidden">Excel</span>
            </button>

            <button
              type="button"
              onClick={handleRefreshAll}
              disabled={refreshing || loading}
              title="Refresh list & inventory stock"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-slate-500 ${refreshing ? 'animate-spin' : ''}`}
              />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. MAIN WORKSPACE CARD: TABS + COMPACT TOOLBAR + FILTER DRAWER + DATA + PAGINATION */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {/* Scrollable Status Tab Pill Bar */}
        <div className="px-3.5 pt-3 pb-2.5 border-b border-slate-100 overflow-x-auto">
          <div className="flex items-center gap-1.5 min-w-max">
            {tabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? tab.accent
                      : 'bg-slate-50 hover:bg-slate-100 text-slate-600 border border-slate-200/80'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`px-1.5 py-0.2 rounded text-[11px] font-mono tabular-nums font-bold ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-white text-slate-700 border border-slate-200/80'
                    }`}
                  >
                    {tab.count.toLocaleString()}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Single Compact Toolbar Row: Instant Search + View Toggle + Collapsible Filters */}
        <div className="px-3.5 py-2.5 bg-slate-50/50 border-b border-slate-100 flex flex-wrap sm:flex-nowrap items-center gap-2">
          {/* Live Debounced Search Input */}
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Instant search: Worker Name, MH Number, Mobile, Taluka, From Name..."
              className="w-full pl-9 pr-8 py-1.5 bg-white border border-slate-200 rounded-lg text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition-colors"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => setSearchInput('')}
                title="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Right Controls: View Toggle + Filters Button */}
          <div className="flex items-center gap-2 shrink-0">
            {/* View Toggle */}
            <div className="inline-flex items-center bg-white border border-slate-200 rounded-lg p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                title="Table View"
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  viewMode === 'table'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <TableIcon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Table</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                title="Cards View"
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  viewMode === 'cards'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Cards</span>
              </button>
            </div>

            {/* Collapsible Filters Toggle */}
            <button
              type="button"
              onClick={() => setFiltersOpen((o) => !o)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filtersOpen || activeFilterCount > 0
                  ? 'bg-teal-50 text-teal-800 border-teal-200 hover:bg-teal-100/70'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Filters</span>
              {activeFilterCount > 0 && (
                <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-mono tabular-nums font-bold bg-teal-600 text-white">
                  {activeFilterCount}
                </span>
              )}
            </button>

            {activeFilterCount > 0 && !filtersOpen && (
              <button
                type="button"
                onClick={handleResetFilters}
                title="Reset all filters"
                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium text-rose-600 hover:bg-rose-50 transition-colors whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Reset</span>
              </button>
            )}
          </div>
        </div>

        {/* Collapsible Filter Drawer */}
        {filtersOpen && (
          <div className="px-3.5 py-3 bg-slate-50/90 border-b border-slate-200/80">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 items-end">
              {/* Taluka */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Taluka
                </label>
                <select
                  value={selectedTaluka}
                  onChange={(e) => setSelectedTaluka(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 cursor-pointer"
                >
                  <option value="">All Talukas</option>
                  {uniqueTalukas.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              {/* From Name */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  From Name
                </label>
                <FromSourceFilterSelect
                  value={fromSourceFilter}
                  onChange={setFromSourceFilter}
                  moduleType="material"
                  placeholder="All Sources"
                  className="w-full"
                />
              </div>

              {/* Source Type */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Source Type
                </label>
                <select
                  value={selectedSourceType}
                  onChange={(e) => setSelectedSourceType(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 cursor-pointer"
                >
                  <option value="">All Types</option>
                  <option value="Registration">New Registration</option>
                  <option value="Renewal">Renewal</option>
                </select>
              </div>

              {/* From Date */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  From Date
                </label>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
                />
              </div>

              {/* To Date */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  To Date
                </label>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
                />
              </div>

              {/* Reset Button */}
              <div>
                <button
                  type="button"
                  onClick={handleResetFilters}
                  disabled={activeFilterCount === 0}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white hover:bg-rose-50 text-slate-700 hover:text-rose-700 border border-slate-200 hover:border-rose-200 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Filters</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 3. DATA CONTENT AREA */}
        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center">
            <LoadingAnimation />
          </div>
        ) : paginatedRecords.length === 0 ? (
          <div className="py-14 px-4 text-center">
            <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
              <Boxes className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-slate-800">
              No matching records found
            </h3>
            <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
              Try adjusting your search query, status tab, or active filters.
            </p>
            {(searchInput || activeFilterCount > 0 || activeTab !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  handleResetFilters();
                  setActiveTab('all');
                }}
                className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Clear Search & Filters
              </button>
            )}
          </div>
        ) : viewMode === 'table' ? (
          <div className="overflow-x-auto max-h-[65vh] overflow-y-auto">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 z-10 bg-slate-50/95 backdrop-blur-xs border-b border-slate-200">
                <tr className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-3 py-2.5 w-10">#</th>
                  <th className="px-3 py-2.5">Worker & MH No</th>
                  <th className="px-3 py-2.5">Contact & Location</th>
                  <th className="px-3 py-2.5 text-center">भांडी</th>
                  <th className="px-3 py-2.5 text-center">पेटी + बॅग</th>
                  <th className="px-3 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-slate-100">
                {paginatedRecords.map((record, idx) => (
                  <MaterialTableRow
                    key={record.id}
                    record={record}
                    rowIndex={startIndex + idx + 1}
                    isAdmin={isAdmin}
                    isCopied={copiedMh === record.mhNumber}
                    updatingBhandi={Boolean(updatingKeys[`${record.id}:bhandi`])}
                    updatingPetiBag={Boolean(updatingKeys[`${record.id}:peti_bag`])}
                    updatingAll={Boolean(updatingKeys[`${record.id}:all`])}
                    onToggleKit={handleToggleKitStatus}
                    onGiveAll={handleGiveAllPending}
                    onOpenQuickEdit={openCustomerDistributionModal}
                    onOpenNotEligible={openNotEligibleModal}
                    onRevertAll={handleRevertAllToPending}
                    onCopyMh={handleCopyMh}
                  />
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-3.5 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 bg-slate-50/40">
            {paginatedRecords.map((record) => (
              <MaterialRecordCard
                key={record.id}
                record={record}
                isAdmin={isAdmin}
                isCopied={copiedMh === record.mhNumber}
                updatingBhandi={Boolean(updatingKeys[`${record.id}:bhandi`])}
                updatingPetiBag={Boolean(updatingKeys[`${record.id}:peti_bag`])}
                updatingAll={Boolean(updatingKeys[`${record.id}:all`])}
                onToggleKit={handleToggleKitStatus}
                onGiveAll={handleGiveAllPending}
                onOpenQuickEdit={openCustomerDistributionModal}
                onOpenNotEligible={openNotEligibleModal}
                onRevertAll={handleRevertAllToPending}
                onCopyMh={handleCopyMh}
              />
            ))}
          </div>
        )}

        {/* 4. CLIENT-SIDE PAGINATION BAR */}
        {!loading && totalFiltered > 0 && (
          <div className="px-4 py-2.5 bg-white border-t border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
            {/* Left: Range + Page Size Selector */}
            <div className="flex items-center flex-wrap gap-3 text-xs text-slate-600">
              <span className="font-mono tabular-nums">
                Showing <strong className="text-slate-900">{startIndex + 1}</strong>–
                <strong className="text-slate-900">{endIndex}</strong> of{' '}
                <strong className="text-slate-900">
                  {totalFiltered.toLocaleString()}
                </strong>
              </span>

              <div className="flex items-center gap-1.5">
                <span className="text-slate-400">Rows:</span>
                <select
                  value={pageSize}
                  onChange={(e) => setPageSize(Number(e.target.value))}
                  className="px-2 py-1 bg-slate-50 border border-slate-200 rounded-md text-xs font-mono tabular-nums font-semibold text-slate-700 focus:outline-none focus:border-teal-500 cursor-pointer"
                >
                  {PAGE_SIZE_OPTIONS.map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Right: Previous / Page Numbers / Next */}
            <div className="flex items-center gap-1 flex-wrap">
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={safePage <= 1}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Prev</span>
              </button>

              {pageNumbers.map((item, idx) =>
                item === 'ellipsis' ? (
                  <span
                    key={`ellipsis-${idx}`}
                    className="px-1.5 text-xs text-slate-400 select-none"
                  >
                    …
                  </span>
                ) : (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setCurrentPage(item)}
                    className={`min-w-[28px] h-7 px-2 rounded-lg text-xs font-mono tabular-nums font-semibold transition-colors cursor-pointer ${
                      item === safePage
                        ? 'bg-slate-900 text-white'
                        : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-200'
                    }`}
                  >
                    {item}
                  </button>
                )
              )}

              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={safePage >= totalPages}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 5. NOT ELIGIBLE MODAL */}
      {notEligibleModalItem && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-md w-full border border-slate-200 shadow-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
                  <XCircle className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Mark Not Eligible
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {notEligibleModalItem.record.workerName} (
                    {notEligibleModalItem.record.mhNumber})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => !isSubmittingNe && setNotEligibleModalItem(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Target Material
                </label>
                <select
                  value={notEligibleModalItem.materialType}
                  onChange={(e) =>
                    setNotEligibleModalItem({
                      ...notEligibleModalItem,
                      materialType: e.target.value as 'bhandi' | 'peti_bag' | 'all',
                    })
                  }
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-medium focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 cursor-pointer"
                >
                  <option value="bhandi">भांडी (Cooking Utensils)</option>
                  <option value="peti_bag">पेटी + बॅग (Trunk Box &amp; Safety Bag)</option>
                  <option value="all">All Materials (भांडी व पेटी + बॅग)</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Reason for Ineligibility <span className="text-rose-500">*</span>
                </label>
                <select
                  value={notEligibleReason}
                  onChange={(e) => setNotEligibleReason(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-medium focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 cursor-pointer"
                >
                  <option value="Not eligible for material">
                    Not eligible for material
                  </option>
                  <option value="Already received from another source">
                    Already received from another source
                  </option>
                  <option value="Other">Other (Requires Remark)</option>
                </select>
              </div>

              {notEligibleReason === 'Other' && (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Manual Remark <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Enter specific reason..."
                    value={customRemark}
                    onChange={(e) => setCustomRemark(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-medium focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Updated By
                  </label>
                  <input
                    type="text"
                    value={neUpdatedBy}
                    onChange={(e) => setNeUpdatedBy(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-medium focus:outline-none focus:border-rose-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Updated Date
                  </label>
                  <input
                    type="date"
                    value={neUpdatedDate}
                    onChange={(e) => setNeUpdatedDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-medium focus:outline-none focus:border-rose-500"
                  />
                </div>
              </div>
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setNotEligibleModalItem(null)}
                disabled={isSubmittingNe}
                className="px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 font-semibold text-xs rounded-lg transition-colors cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmNotEligible}
                disabled={isSubmittingNe}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {isSubmittingNe ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <XCircle className="w-3.5 h-3.5" />
                )}
                <span>Confirm Not Eligible</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. QUICK KIT ENTRY MODAL (Fast Lookup + Auto-fill + Save & Next) */}
      {customerModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-lg w-full border border-slate-200 shadow-xl overflow-hidden max-h-[92vh] flex flex-col">
            {/* Header */}
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-teal-600 text-white flex items-center justify-center shrink-0">
                  <Boxes className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-900 truncate">
                      {selectedCustomer?.isLegacyRecord
                        ? 'जुनी नोंद किट पडताळणी (Legacy Verification)'
                        : selectedCustomer
                        ? 'किट वाटप संपादन (Update Kit Entry)'
                        : 'Quick Kit Entry (किट वाटप नोंद)'}
                    </h3>
                    {sessionProcessedCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums font-bold bg-emerald-100 text-emerald-800 whitespace-nowrap">
                        +{sessionProcessedCount} saved
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500">
                    MH नंबर किंवा मोबाईल नंबर टाका आणि वाटप केलेले किट निवडा
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => submissionStatus !== 'saving' && setCustomerModalOpen(false)}
                disabled={submissionStatus === 'saving'}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer disabled:opacity-40"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitQuickKitEntry('close');
              }}
              className="p-5 space-y-4 overflow-y-auto text-xs"
            >
              {formError && (
                <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-rose-800 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Fast Worker Lookup */}
              <div className="relative">
                <label className="block font-semibold text-slate-700 mb-1">
                  MH Number / Mobile / Worker Name <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    ref={lookupInputRef}
                    type="text"
                    value={customerLookupQuery}
                    onChange={(e) => handleLookupQueryChange(e.target.value)}
                    disabled={submissionStatus === 'saving'}
                    placeholder="Type MH Number, Mobile, or Worker Name..."
                    className="w-full pl-9 pr-8 py-2 bg-white border border-slate-300 rounded-lg text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
                  />
                  {customerLookupQuery && (
                    <button
                      type="button"
                      onClick={() => handleLookupQueryChange('')}
                      disabled={submissionStatus === 'saving'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Live Lookup Suggestions Dropdown */}
                {lookupSuggestions.length > 0 && (
                  <div className="mt-1.5 bg-white border border-slate-200 rounded-lg shadow-lg divide-y divide-slate-100 max-h-48 overflow-y-auto">
                    {lookupSuggestions.map((w) => {
                      const pbStatus = getPetiBagStatus(w);
                      return (
                        <button
                          key={w.id}
                          type="button"
                          onClick={() => selectWorkerForQuickEntry(w)}
                          className="w-full px-3 py-2 text-left hover:bg-teal-50/70 transition-colors flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 truncate">
                              {w.workerName}
                            </div>
                            <div className="text-[11px] font-mono tabular-nums text-slate-500 flex items-center gap-2">
                              <span className="text-teal-700 font-semibold">
                                {w.mhNumber}
                              </span>
                              <span>{w.mobileNumber}</span>
                              {w.taluka && <span className="font-sans">{w.taluka}</span>}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {(
                              [
                                { key: 'bhandi' as KitGroup, st: w.bhandiStatus },
                                { key: 'peti_bag' as KitGroup, st: pbStatus },
                              ] as const
                            ).map((badge) => (
                              <span
                                key={badge.key}
                                className={`px-1.5 py-0.5 rounded text-[10px] font-semibold whitespace-nowrap ${
                                  badge.st === 'Given'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : badge.st === 'Not Eligible'
                                    ? 'bg-rose-100 text-rose-700'
                                    : 'bg-amber-100 text-amber-800'
                                }`}
                              >
                                {KIT_META[badge.key].marathi}
                              </span>
                            ))}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Matched Worker Summary Banner */}
                {selectedCustomer && (
                  <div className="mt-2 p-2.5 bg-teal-50/60 border border-teal-200 rounded-lg flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 font-bold text-slate-900">
                        <UserIcon className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                        <span className="truncate">{selectedCustomer.workerName}</span>
                      </div>
                      <div className="text-[11px] text-slate-600 mt-0.5 flex items-center gap-2 flex-wrap">
                        <span className="font-mono tabular-nums font-semibold text-teal-700">
                          {selectedCustomer.mhNumber}
                        </span>
                        {selectedCustomer.mobileNumber && (
                          <span className="font-mono tabular-nums">
                            {selectedCustomer.mobileNumber}
                          </span>
                        )}
                        {selectedCustomer.taluka && (
                          <span>• {selectedCustomer.taluka}</span>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleLookupQueryChange('')}
                      className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 px-2 py-1 rounded hover:bg-white cursor-pointer shrink-0"
                    >
                      Change
                    </button>
                  </div>
                )}
              </div>

              {/* Kit Checkboxes (1. भांडी, 2. पेटी + बॅग) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="font-semibold text-slate-700">
                    साहित्य किट निवडा (Select Kits Given)
                  </label>
                  <button
                    type="button"
                    disabled={submissionStatus === 'saving'}
                    onClick={() => {
                      const bothChecked = formBhandi && formPetiBag;
                      setFormBhandi(!bothChecked);
                      setFormPetiBag(!bothChecked);
                    }}
                    className="text-[11px] font-semibold text-teal-700 hover:text-teal-900 cursor-pointer"
                  >
                    {formBhandi && formPetiBag ? 'Unselect All' : 'Select Both Kits'}
                  </button>
                </div>

                {(
                  [
                    {
                      key: 'bhandi' as KitGroup,
                      checked: formBhandi,
                      setter: setFormBhandi,
                      existing: selectedCustomer?.bhandiStatus,
                      stock: stockSummary.bhandi.availableStock,
                    },
                    {
                      key: 'peti_bag' as KitGroup,
                      checked: formPetiBag,
                      setter: setFormPetiBag,
                      existing: selectedCustomer
                        ? getPetiBagStatus(selectedCustomer)
                        : undefined,
                      stock: stockSummary.petiBagStock,
                    },
                  ] as const
                ).map((item, idx) => (
                  <label
                    key={item.key}
                    className={`flex items-center justify-between p-3 rounded-lg border transition-colors cursor-pointer ${
                      item.checked
                        ? 'bg-emerald-50/70 border-emerald-300'
                        : 'bg-white border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        checked={item.checked}
                        onChange={(e) => item.setter(e.target.checked)}
                        disabled={submissionStatus === 'saving'}
                        className="w-4 h-4 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500 cursor-pointer"
                      />
                      <div>
                        <div className="font-bold text-slate-800 flex items-center gap-1.5 flex-wrap">
                          <span>
                            {idx + 1}. {KIT_META[item.key].marathi} (
                            {KIT_META[item.key].english})
                          </span>
                          {item.existing === 'Given' && (
                            <span className="px-1.5 py-0.2 rounded text-[10px] bg-emerald-100 text-emerald-800 font-semibold">
                              आधीच दिले ✓
                            </span>
                          )}
                          {item.existing === 'Not Eligible' && (
                            <span className="px-1.5 py-0.2 rounded text-[10px] bg-rose-100 text-rose-700 font-semibold">
                              Not Eligible
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-slate-500">
                          {KIT_META[item.key].desc}
                        </span>
                      </div>
                    </div>
                    <span
                      className={`text-[11px] font-mono tabular-nums font-semibold px-2 py-0.5 rounded whitespace-nowrap shrink-0 ${
                        item.stock <= 0
                          ? 'bg-rose-100 text-rose-700'
                          : item.stock <= 15
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      Stock: {item.stock}
                    </span>
                  </label>
                ))}
              </div>

              {/* Operator, Date & Optional Remark */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    ऑपरेटर नाव (Updated By)
                  </label>
                  <input
                    type="text"
                    value={formUpdatedBy}
                    onChange={(e) => setFormUpdatedBy(e.target.value)}
                    disabled={submissionStatus === 'saving'}
                    className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs outline-none focus:border-teal-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    वितरण तारीख (Date)
                  </label>
                  <div className="relative">
                    <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="date"
                      value={formUpdatedDate}
                      onChange={(e) => setFormUpdatedDate(e.target.value)}
                      disabled={submissionStatus === 'saving'}
                      className="w-full pl-8 pr-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs outline-none focus:border-teal-500"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Remark (Optional)
                </label>
                <input
                  type="text"
                  value={formRemark}
                  onChange={(e) => setFormRemark(e.target.value)}
                  disabled={submissionStatus === 'saving'}
                  placeholder="Optional counter note..."
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs outline-none focus:border-teal-500"
                />
              </div>

              {/* Modal Actions: Cancel + Save & Next + Save & Close */}
              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => setCustomerModalOpen(false)}
                  disabled={submissionStatus === 'saving'}
                  className="px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 font-semibold text-xs rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => submitQuickKitEntry('next')}
                    disabled={
                      submissionStatus === 'saving' || submissionStatus === 'submitted'
                    }
                    className="px-3.5 py-2 rounded-lg font-semibold text-xs bg-slate-900 hover:bg-slate-800 text-white transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    {submissionStatus === 'saving' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <ArrowRight className="w-3.5 h-3.5" />
                    )}
                    <span>Save & Next</span>
                  </button>

                  <button
                    type="submit"
                    disabled={
                      submissionStatus === 'saving' || submissionStatus === 'submitted'
                    }
                    className={`px-4 py-2 rounded-lg font-semibold text-xs transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
                      submissionStatus === 'submitted'
                        ? 'bg-emerald-600 text-white'
                        : submissionStatus === 'saving'
                        ? 'bg-amber-600 text-white opacity-80 cursor-not-allowed'
                        : 'bg-teal-600 hover:bg-teal-700 text-white'
                    }`}
                  >
                    {submissionStatus === 'saving' ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Saving...</span>
                      </>
                    ) : submissionStatus === 'submitted' ? (
                      <>
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                        <span>Saved ✓</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{selectedCustomer ? 'Save & Close' : 'Submit'}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
