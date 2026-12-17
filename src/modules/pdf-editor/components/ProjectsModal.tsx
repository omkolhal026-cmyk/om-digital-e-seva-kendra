import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Database,
  Download,
  FileText,
  FolderOpen,
  Info,
  Loader2,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { PdfProject } from '../types';
import {
  exportAllDataBackupJson,
  getStorageEnvironmentInfo,
  importAllDataBackupJson,
} from '../utils/storage';

interface ProjectsModalProps {
  projects: PdfProject[];
  activeProjectId: string | null;
  onOpenProject: (project: PdfProject) => void;
  onDeleteProject: (id: string) => Promise<void>;
  onRefreshProjects: () => Promise<void>;
  onRefreshHistory?: () => Promise<void>;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
  onClose: () => void;
}

export const ProjectsModal: React.FC<ProjectsModalProps> = ({
  projects,
  activeProjectId,
  onOpenProject,
  onDeleteProject,
  onRefreshProjects,
  onRefreshHistory,
  onNotify,
  onClose,
}) => {
  const [search, setSearch] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const envInfo = useMemo(() => getStorageEnvironmentInfo(), []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q) ||
        p.fileName.toLowerCase().includes(q)
    );
  }, [projects, search]);

  const handleExportBackup = async () => {
    try {
      setIsBusy(true);
      const { json, projectCount, historyCount } = await exportAllDataBackupJson();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const dateStr = new Date().toISOString().slice(0, 10);
      a.download = `sevaform-pdf-all-data-backup-${dateStr}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      onNotify(
        `Exported ${projectCount} project(s) & ${historyCount} history record(s) to JSON backup`,
        'success'
      );
    } catch (err: any) {
      onNotify(err?.message || 'Backup export failed', 'error');
    } finally {
      setIsBusy(false);
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setIsBusy(true);
      const text = await file.text();
      const { projectsImported, historyImported } = await importAllDataBackupJson(text);
      await onRefreshProjects();
      if (onRefreshHistory) await onRefreshHistory();
      onNotify(
        `Imported ${projectsImported} project(s) & ${historyImported} history record(s)`,
        'success'
      );
    } catch (err: any) {
      onNotify(err?.message || 'Failed to import backup file', 'error');
    } finally {
      setIsBusy(false);
    }
  };

  const handleManualRefresh = async () => {
    try {
      setIsBusy(true);
      await onRefreshProjects();
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <FolderOpen className="w-4 h-4 text-blue-700" />
            <div>
              <h2 className="text-sm font-bold text-slate-900">Saved Form Projects</h2>
              <p className="text-[11px] text-slate-500 tabular-nums flex items-center gap-1.5">
                <span>
                  {projects.length} reusable template{projects.length === 1 ? '' : 's'}
                </span>
                <span>·</span>
                <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                  <Database className="w-3 h-3" />
                  Synced to Database + Local
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              ref={importInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportFile}
              className="hidden"
            />
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void handleManualRefresh()}
              className="p-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 disabled:opacity-45"
              title="Refresh saved projects"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isBusy ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => importInputRef.current?.click()}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 flex items-center gap-1.5 whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Import Backup</span>
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={handleExportBackup}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 disabled:opacity-45 flex items-center gap-1.5 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export All (.json)</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Preview / Origin Storage Indicator */}
        {envInfo.isPreview && (
          <div
            className="px-5 py-2 bg-amber-50 border-b border-amber-200 flex items-center justify-between gap-2 text-[11px] text-amber-900"
            title={`Current origin: ${envInfo.origin || 'preview'}`}
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <Info className="w-3.5 h-3.5 text-amber-700 shrink-0" />
              <span className="truncate">
                <strong>Preview URL:</strong> Projects save to the office database &amp; browser
                cache. Use <strong>Export All (.json)</strong> anytime for an offline backup copy.
              </span>
            </div>
            <span className="font-mono text-[10px] text-amber-700 shrink-0 hidden md:inline">
              {envInfo.origin.replace(/^https?:\/\//, '')}
            </span>
          </div>
        )}

        {/* Search */}
        <div className="px-5 py-3 border-b border-slate-200">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search saved form templates by name or PDF file..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-blue-500"
            />
          </div>
        </div>

        {/* Project Grid */}
        <div className="flex-1 overflow-y-auto p-5">
          {filtered.length === 0 ? (
            <div className="py-14 text-center space-y-2">
              <FileText className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-sm font-semibold text-slate-700">
                {projects.length === 0 ? 'No saved projects yet' : 'No matching projects found'}
              </p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Upload a blank PDF form, arrange Fixed & Customer fields, and click Save Project to
                reuse it for every future applicant.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filtered.map((proj) => {
                const isActive = proj.id === activeProjectId;
                const fixedCount = proj.fields.filter((f) => f.role === 'fixed').length;
                const customerCount = proj.fields.filter((f) => f.role === 'customer').length;
                const isConfirming = confirmDeleteId === proj.id;

                return (
                  <div
                    key={proj.id}
                    className={`rounded-lg border flex flex-col overflow-hidden transition-colors ${
                      isActive
                        ? 'border-blue-600 ring-1 ring-blue-600/20 bg-blue-50/20'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className="h-36 bg-slate-100 border-b border-slate-200 flex items-center justify-center overflow-hidden relative">
                      {proj.thumbnailDataUrl ? (
                        <img
                          src={proj.thumbnailDataUrl}
                          alt={proj.name}
                          className="w-full h-full object-contain p-1.5"
                        />
                      ) : (
                        <FileText className="w-8 h-8 text-slate-300" />
                      )}
                      {isActive && (
                        <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded bg-blue-700 text-white text-[10px] font-semibold">
                          Active
                        </span>
                      )}
                    </div>

                    <div className="p-3 flex-1 flex flex-col justify-between gap-3">
                      <div className="space-y-1">
                        <h3 className="text-xs font-bold text-slate-900 line-clamp-1">
                          {proj.name}
                        </h3>
                        {proj.description && (
                          <p className="text-[11px] text-slate-500 line-clamp-2">
                            {proj.description}
                          </p>
                        )}
                        <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                          {proj.pageCount}p · {customerCount} customer · {fixedCount} fixed
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono tabular-nums">
                          Updated {new Date(proj.updatedAt).toLocaleDateString('en-GB')}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 pt-2 border-t border-slate-100">
                        <button
                          type="button"
                          onClick={() => onOpenProject(proj)}
                          className="flex-1 py-1.5 px-2.5 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold transition-colors"
                        >
                          Open
                        </button>
                        {isConfirming ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={deletingId === proj.id}
                              onClick={async (e) => {
                                e.stopPropagation();
                                setDeletingId(proj.id);
                                try {
                                  await onDeleteProject(proj.id);
                                  setConfirmDeleteId(null);
                                } finally {
                                  setDeletingId(null);
                                }
                              }}
                              className="py-1.5 px-2 rounded-md bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-[11px] font-semibold flex items-center gap-1"
                            >
                              {deletingId === proj.id ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <Check className="w-3 h-3" />
                              )}
                              <span>{deletingId === proj.id ? 'Deleting...' : 'Confirm'}</span>
                            </button>
                            <button
                              type="button"
                              disabled={deletingId === proj.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                setConfirmDeleteId(null);
                              }}
                              className="py-1.5 px-2 rounded-md border border-slate-200 text-slate-600 disabled:opacity-50 text-[11px]"
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={deletingId !== null}
                            onClick={(e) => {
                              e.stopPropagation();
                              setConfirmDeleteId(proj.id);
                            }}
                            className="p-1.5 rounded-md border border-slate-200 text-slate-500 hover:text-red-700 hover:bg-red-50 disabled:opacity-50 transition-colors"
                            title="Delete project"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
