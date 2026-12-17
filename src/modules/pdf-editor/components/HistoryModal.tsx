import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Check,
  Database,
  Download,
  Edit3,
  Eye,
  FileText,
  History,
  Info,
  Printer,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { FormHistoryRecord } from '../types';
import {
  ensureHistoryPdfBytes,
  formatDateKeyDDMMYYYY,
  formatTimeShort,
  getLocalDateKey,
  getRelativeDateKey,
  getStorageEnvironmentInfo,
  normalizeHistoryDateKey,
} from '../utils/storage';
import { destroyPdfHandle, loadPdfDocument } from '../utils/pdfWorker';

interface HistoryModalProps {
  records: FormHistoryRecord[];
  onRePrint: (record: FormHistoryRecord) => void | Promise<void>;
  onReDownload: (record: FormHistoryRecord) => void | Promise<void>;
  onOpenInEditor: (record: FormHistoryRecord) => void;
  onDeleteRecord: (id: string) => Promise<void>;
  onExportAllData?: () => void | Promise<void>;
  onImportAllData?: () => void;
  onClose: () => void;
}

type DateFilterPreset = 'today' | 'yesterday' | 'last7' | 'month' | 'all' | 'exact' | 'range';

const InlinePdfPreviewModal: React.FC<{
  record: FormHistoryRecord;
  onRePrint: (record: FormHistoryRecord) => void;
  onReDownload: (record: FormHistoryRecord) => void;
  onOpenInEditor: (record: FormHistoryRecord) => void;
  onClose: () => void;
}> = ({ record, onRePrint, onReDownload, onOpenInEditor, onClose }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    let cancelled = false;
    let handle: Awaited<ReturnType<typeof loadPdfDocument>> | null = null;

    async function renderAllPages() {
      try {
        setStatus('loading');
        const fullRecord = await ensureHistoryPdfBytes(record);
        if (cancelled) return;
        handle = await loadPdfDocument(fullRecord.exportedPdfBytes);
        if (cancelled) return;

        const container = containerRef.current;
        if (!container) return;
        container.innerHTML = '';

        const total = handle.pdfDoc.numPages;
        for (let p = 1; p <= total; p++) {
          if (cancelled) break;
          const page = await handle.pdfDoc.getPage(p);
          const baseVp = page.getViewport({ scale: 1 });
          const targetW = 720;
          const scale = targetW / Math.max(1, baseVp.width);
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          const vp = page.getViewport({ scale: scale * dpr });

          const wrapper = document.createElement('div');
          wrapper.className = 'flex flex-col items-center gap-1';

          const label = document.createElement('div');
          label.className = 'text-[11px] font-mono text-slate-400';
          label.textContent = `Page ${p} of ${total}`;

          const canvas = document.createElement('canvas');
          canvas.width = Math.round(vp.width);
          canvas.height = Math.round(vp.height);
          canvas.style.width = `${Math.round(baseVp.width * scale)}px`;
          canvas.style.height = `${Math.round(baseVp.height * scale)}px`;
          canvas.className = 'bg-white shadow-md rounded border border-slate-300';

          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            await page.render({ canvasContext: ctx, viewport: vp, canvas } as any).promise;
          }

          wrapper.appendChild(label);
          wrapper.appendChild(canvas);
          container.appendChild(wrapper);
        }

        if (!cancelled) setStatus('ready');
      } catch {
        if (!cancelled) setStatus('error');
      }
    }

    renderAllPages();
    return () => {
      cancelled = true;
      destroyPdfHandle(handle);
    };
  }, [record]);

  return (
    <div className="fixed inset-0 z-[60] bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-900 truncate">{record.customerSummary}</h3>
            <p className="text-[11px] text-slate-500 font-mono tabular-nums truncate">
              {record.projectName} · {formatDateKeyDDMMYYYY(record.dateKey)}{' '}
              {formatTimeShort(record.createdAt)}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onRePrint(record)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Re-Print</span>
            </button>
            <button
              type="button"
              onClick={() => onReDownload(record)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Re-Download</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenInEditor(record);
              }}
              className="px-2.5 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Open in Editor</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto bg-slate-200/80 p-6">
          {status === 'loading' && (
            <div className="text-center py-12 text-xs font-medium text-slate-600">
              Rendering saved PDF pages...
            </div>
          )}
          {status === 'error' && (
            <div className="text-center py-12 text-xs font-medium text-red-700">
              Could not render preview. Try Re-Download to open this PDF directly.
            </div>
          )}
          <div ref={containerRef} className="space-y-6 flex flex-col items-center" />
        </div>
      </div>
    </div>
  );
};

export const HistoryModal: React.FC<HistoryModalProps> = ({
  records,
  onRePrint,
  onReDownload,
  onOpenInEditor,
  onDeleteRecord,
  onExportAllData,
  onImportAllData,
  onClose,
}) => {
  const [preset, setPreset] = useState<DateFilterPreset>('all');
  const [exactDate, setExactDate] = useState<string>(getLocalDateKey());
  const [fromDate, setFromDate] = useState<string>(getRelativeDateKey(-7));
  const [toDate, setToDate] = useState<string>(getLocalDateKey());
  const [search, setSearch] = useState<string>('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [previewRecord, setPreviewRecord] = useState<FormHistoryRecord | null>(null);
  const envInfo = useMemo(() => getStorageEnvironmentInfo(), []);

  const todayKey = getLocalDateKey();
  const yesterdayKey = getRelativeDateKey(-1);
  const last7Start = getRelativeDateKey(-6);
  const monthPrefix = todayKey.slice(0, 7); // YYYY-MM

  const todayCount = useMemo(
    () =>
      records.filter(
        (rec) => normalizeHistoryDateKey(rec.dateKey, rec.createdAt) === todayKey
      ).length,
    [records, todayKey]
  );

  const filteredRecords = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((rec) => {
      const recDateKey = normalizeHistoryDateKey(rec.dateKey, rec.createdAt);
      // Date filter
      if (preset === 'today' && recDateKey !== todayKey) return false;
      if (preset === 'yesterday' && recDateKey !== yesterdayKey) return false;
      if (preset === 'last7' && (recDateKey < last7Start || recDateKey > todayKey)) return false;
      if (preset === 'month' && !recDateKey.startsWith(monthPrefix)) return false;
      if (preset === 'exact' && exactDate && recDateKey !== exactDate) return false;
      if (preset === 'range') {
        if (fromDate && recDateKey < fromDate) return false;
        if (toDate && recDateKey > toDate) return false;
      }

      // Marathi/English search
      if (q) {
        const hay = `${rec.searchableText} ${rec.customerSummary} ${rec.projectName} ${rec.fileName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [records, preset, todayKey, yesterdayKey, last7Start, monthPrefix, exactDate, fromDate, toDate, search]);

  const groupedByDate = useMemo(() => {
    const map = new Map<string, FormHistoryRecord[]>();
    for (const rec of filteredRecords) {
      const recDateKey = normalizeHistoryDateKey(rec.dateKey, rec.createdAt);
      const list = map.get(recDateKey) || [];
      list.push(rec);
      map.set(recDateKey, list);
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filteredRecords]);

  return (
    <>
      <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
        <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden">
          {/* Header */}
          <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <History className="w-4 h-4 text-blue-700" />
              <div>
                <h2 className="text-sm font-bold text-slate-900">Date-Wise Form History</h2>
                <p className="text-[11px] text-slate-500 font-mono tabular-nums flex items-center gap-1.5">
                  <span>
                    {filteredRecords.length} shown · {records.length} total saved
                  </span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1 text-emerald-700 font-sans font-medium">
                    <Database className="w-3 h-3" />
                    Database + Local
                  </span>
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {onImportAllData && (
                <button
                  type="button"
                  onClick={onImportAllData}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Import Backup</span>
                </button>
              )}
              {onExportAllData && (
                <button
                  type="button"
                  onClick={() => void onExportAllData()}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export All (.json)</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Preview / Origin Notice */}
          {envInfo.isPreview && (
            <div
              className="px-5 py-2 bg-amber-50 border-b border-amber-200 flex items-center justify-between gap-2 text-[11px] text-amber-900"
              title={`Current origin: ${envInfo.origin || 'preview'}`}
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <Info className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                <span className="leading-snug">
                  <strong>Preview URL:</strong> Form history syncs to the office database &amp;
                  browser cache. Use <strong>Export All (.json)</strong> to move or archive offline.
                </span>
              </div>
              <span className="font-mono text-[10px] text-amber-700 shrink-0 hidden lg:inline">
                {envInfo.origin.replace(/^https?:\/\//, '')}
              </span>
            </div>
          )}

          {/* Filter & Search Bar */}
          <div className="px-5 py-3 border-b border-slate-200 space-y-2.5 bg-white">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: `All Dates (${records.length})` },
                  { id: 'today', label: `Today (${todayCount})` },
                  { id: 'yesterday', label: 'Yesterday' },
                  { id: 'last7', label: 'Last 7 Days' },
                  { id: 'month', label: 'This Month' },
                ] as { id: DateFilterPreset; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setPreset(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    preset === tab.id
                      ? 'bg-blue-700 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}

              <div className="h-4 w-px bg-slate-200 mx-1 hidden sm:block" />

              {/* Exact Date */}
              <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                <span>Date:</span>
                <input
                  type="date"
                  value={exactDate}
                  onChange={(e) => {
                    setExactDate(e.target.value);
                    setPreset('exact');
                  }}
                  className={`text-xs font-mono border rounded-md px-2 py-1 focus:outline-none ${
                    preset === 'exact'
                      ? 'border-blue-600 bg-blue-50 text-blue-900'
                      : 'border-slate-200 bg-white text-slate-700'
                  }`}
                />
              </label>

              {/* From - To Range */}
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                <span>Range:</span>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => {
                    setFromDate(e.target.value);
                    setPreset('range');
                  }}
                  className={`text-xs font-mono border rounded-md px-2 py-1 focus:outline-none ${
                    preset === 'range'
                      ? 'border-blue-600 bg-blue-50 text-blue-900'
                      : 'border-slate-200 bg-white text-slate-700'
                  }`}
                />
                <span>to</span>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => {
                    setToDate(e.target.value);
                    setPreset('range');
                  }}
                  className={`text-xs font-mono border rounded-md px-2 py-1 focus:outline-none ${
                    preset === 'range'
                      ? 'border-blue-600 bg-blue-50 text-blue-900'
                      : 'border-slate-200 bg-white text-slate-700'
                  }`}
                />
              </div>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search customer name, mobile, village, or form name (मराठी / English)..."
                className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-blue-500"
              />
            </div>
          </div>

          {/* Date-Grouped History List */}
          <div className="flex-1 overflow-y-auto p-5 space-y-6">
            {groupedByDate.length === 0 ? (
              <div className="py-16 text-center space-y-2">
                <History className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="text-sm font-semibold text-slate-700">
                  No forms found for this filter
                </p>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Every printed or downloaded PDF form is automatically archived here by local date
                  so you can preview, re-print, or reopen it anytime.
                </p>
                {preset !== 'all' && records.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setPreset('all')}
                    className="mt-2 px-3 py-1.5 rounded-lg bg-blue-700 text-white text-xs font-semibold"
                  >
                    Show All Dates ({records.length})
                  </button>
                )}
              </div>
            ) : (
              groupedByDate.map(([dateKey, items]) => (
                <section key={dateKey} className="space-y-2.5">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-1.5">
                    <h3 className="text-xs font-bold text-slate-800 font-mono tabular-nums">
                      {formatDateKeyDDMMYYYY(dateKey)}
                      {dateKey === todayKey && (
                        <span className="ml-2 text-blue-700 font-sans">· Today</span>
                      )}
                      {dateKey === yesterdayKey && (
                        <span className="ml-2 text-slate-500 font-sans">· Yesterday</span>
                      )}
                    </h3>
                    <span className="text-[11px] text-slate-500 font-mono tabular-nums">
                      {items.length} form{items.length === 1 ? '' : 's'}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {items.map((rec) => {
                      const isConfirming = confirmDeleteId === rec.id;
                      return (
                        <div
                          key={rec.id}
                          className="rounded-lg border border-slate-200 bg-white hover:border-slate-300 p-3 flex flex-col sm:flex-row sm:items-center gap-3 transition-colors"
                        >
                          {/* Thumbnail */}
                          <button
                            type="button"
                            onClick={() => setPreviewRecord(rec)}
                            className="w-12 h-16 rounded border border-slate-200 bg-slate-50 overflow-hidden shrink-0 flex items-center justify-center hover:border-blue-400 transition-colors"
                            title="Preview PDF"
                          >
                            {rec.thumbnailDataUrl ? (
                              <img
                                src={rec.thumbnailDataUrl}
                                alt={rec.customerSummary}
                                className="w-full h-full object-contain"
                              />
                            ) : (
                              <FileText className="w-5 h-5 text-slate-400" />
                            )}
                          </button>

                          {/* Details */}
                          <div className="flex-1 min-w-0 space-y-0.5">
                            <div className="text-xs font-bold text-slate-900 truncate">
                              {rec.customerSummary}
                            </div>
                            <div className="text-[11px] text-slate-600 truncate">
                              {rec.projectName || rec.fileName}
                            </div>
                            <div className="text-[11px] text-slate-500 font-mono tabular-nums flex flex-wrap items-center gap-x-2">
                              <span>{formatTimeShort(rec.createdAt)}</span>
                              <span>·</span>
                              <span
                                className={
                                  rec.action === 'print'
                                    ? 'text-emerald-700 font-semibold font-sans'
                                    : 'text-blue-700 font-semibold font-sans'
                                }
                              >
                                {rec.action === 'print' ? 'Printed' : 'Downloaded'}
                              </span>
                              <span>·</span>
                              <span>{rec.pageCount}p</span>
                            </div>
                          </div>

                          {/* Actions */}
                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => setPreviewRecord(rec)}
                              className="px-2.5 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center gap-1"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Preview</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onRePrint(rec)}
                              className="px-2.5 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center gap-1"
                            >
                              <Printer className="w-3.5 h-3.5" />
                              <span>Re-Print</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onReDownload(rec)}
                              className="px-2.5 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center gap-1"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>Download</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenInEditor(rec)}
                              className="px-2.5 py-1.5 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold flex items-center gap-1"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Edit</span>
                            </button>

                            {isConfirming ? (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await onDeleteRecord(rec.id);
                                    setConfirmDeleteId(null);
                                  }}
                                  className="px-2 py-1.5 rounded-md bg-red-600 hover:bg-red-700 text-white text-[11px] font-semibold flex items-center gap-1"
                                >
                                  <Check className="w-3 h-3" />
                                  <span>Delete</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="px-2 py-1.5 rounded-md border border-slate-200 text-slate-600 text-[11px]"
                                >
                                  No
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(rec.id)}
                                className="p-1.5 rounded-md border border-slate-200 text-slate-400 hover:text-red-700 hover:bg-red-50 transition-colors"
                                title="Delete history record"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              ))
            )}
          </div>
        </div>
      </div>

      {previewRecord && (
        <InlinePdfPreviewModal
          record={previewRecord}
          onRePrint={onRePrint}
          onReDownload={onReDownload}
          onOpenInEditor={onOpenInEditor}
          onClose={() => setPreviewRecord(null)}
        />
      )}
    </>
  );
};
