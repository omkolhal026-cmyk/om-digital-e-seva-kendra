import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Plus,
  Edit2,
  Trash2,
  Check,
  Search,
  MapPin,
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import type { User, VerificationTalukaRecord } from '../types';
import { dispatchVerificationTalukasUpdated } from '../hooks/useVerificationTalukas';

interface ManageTalukasModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser?: Pick<User, 'role' | 'name' | 'username'> | null;
  onTalukaAdded?: (newTalukaName: string) => void;
  onTalukaRenamed?: (oldName: string, newName: string) => void;
}

function normalizeDisplayPreview(raw: string): string {
  const collapsed = String(raw || '').trim().replace(/\s+/g, ' ');
  if (!collapsed) return '';
  return collapsed
    .split(' ')
    .map((word) => {
      if (/^[A-Za-z][A-Za-z0-9'.-]*$/.test(word)) {
        return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
      }
      return word;
    })
    .join(' ');
}

export const ManageTalukasModal: React.FC<ManageTalukasModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  onTalukaAdded,
  onTalukaRenamed,
}) => {
  const isAdmin = currentUser?.role === 'admin';

  const [talukas, setTalukas] = useState<VerificationTalukaRecord[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Add state
  const [newName, setNewName] = useState<string>('');
  const [isAdding, setIsAdding] = useState<boolean>(false);

  // Edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState<string>('');
  const [isSavingEdit, setIsSavingEdit] = useState<boolean>(false);

  // Delete state (confirmation or in-use protection notice)
  const [deleteTarget, setDeleteTarget] = useState<VerificationTalukaRecord | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  const getAuthHeaders = (): Record<string, string> => {
    const token = sessionStorage.getItem('om_eseva_token') || '';
    return token ? { Authorization: `Bearer ${token}` } : {};
  };

  const fetchTalukas = async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/verification-talukas', {
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders(),
        },
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'तालुके लोड करताना त्रुटी आली.');
      }
      const data = await res.json();
      if (Array.isArray(data)) {
        setTalukas(data);
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'तालुक्यांची यादी लोड करता आली नाही.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchTalukas();
      setNewName('');
      setSearchTerm('');
      setErrorMessage(null);
      setSuccessMessage(null);
      setEditingId(null);
      setEditValue('');
      setDeleteTarget(null);
    }
  }, [isOpen]);

  const filteredTalukas = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return talukas;
    return talukas.filter((t) => t.name.toLowerCase().includes(q));
  }, [talukas, searchTerm]);

  const handleAddTaluka = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;

    const normalized = normalizeDisplayPreview(newName);
    if (!normalized || normalized.length < 2) {
      setErrorMessage('कृपया वैध तालुक्याचे नाव प्रविष्ट करा (Please enter a valid Taluka name).');
      return;
    }

    // Immediate client-side duplicate check
    const duplicate = talukas.find(
      (t) => t.name.trim().toLowerCase() === normalized.toLowerCase()
    );
    if (duplicate) {
      setErrorMessage(`"${duplicate.name}" हा तालुका आधीच अस्तित्वात आहे (Duplicate Taluka not allowed).`);
      return;
    }

    setIsAdding(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const res = await fetch('/api/verification-talukas', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders(),
        },
        body: JSON.stringify({ name: normalized }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'तालुका जोडताना त्रुटी आली.');
      }

      const savedName = data?.taluka?.name || normalized;
      setNewName('');
      setSuccessMessage(`"${savedName}" तालुका यशस्वीरित्या सेव्ह केला गेला आणि ड्रॉपडाऊनमध्ये जोडला गेला.`);
      await fetchTalukas();
      dispatchVerificationTalukasUpdated({ action: 'add', name: savedName });
      if (onTalukaAdded) {
        onTalukaAdded(savedName);
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'तालुका जोडण्यात अडचण आली.');
    } finally {
      setIsAdding(false);
    }
  };

  const startEditing = (record: VerificationTalukaRecord) => {
    if (!isAdmin) return;
    setEditingId(record.id);
    setEditValue(record.name);
    setDeleteTarget(null);
    setErrorMessage(null);
    setSuccessMessage(null);
  };

  const handleSaveEdit = async (record: VerificationTalukaRecord) => {
    if (!isAdmin) return;
    const normalized = normalizeDisplayPreview(editValue);
    if (!normalized || normalized.length < 2) {
      setErrorMessage('कृपया वैध तालुक्याचे नाव प्रविष्ट करा (Please enter a valid Taluka name).');
      return;
    }

    if (normalized === record.name) {
      setEditingId(null);
      return;
    }

    const duplicate = talukas.find(
      (t) => t.id !== record.id && t.name.trim().toLowerCase() === normalized.toLowerCase()
    );
    if (duplicate) {
      setErrorMessage(`"${duplicate.name}" हा तालुका आधीच अस्तित्वात आहे (Duplicate Taluka not allowed).`);
      return;
    }

    setIsSavingEdit(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const res = await fetch(`/api/verification-talukas/${encodeURIComponent(record.id)}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders(),
        },
        body: JSON.stringify({ name: normalized }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'तालुका अपडेट करताना त्रुटी आली.');
      }

      const updatedName = data?.taluka?.name || normalized;
      setEditingId(null);
      setEditValue('');
      setSuccessMessage(
        `"${record.name}" चे नाव बदलून "${updatedName}" केले गेले. जुन्या नोंदी सुरक्षित आहेत.`
      );
      await fetchTalukas();
      dispatchVerificationTalukasUpdated({
        action: 'edit',
        oldName: record.name,
        name: updatedName,
      });
      if (onTalukaRenamed) {
        onTalukaRenamed(record.name, updatedName);
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'तालुका अपडेट करण्यात अडचण आली.');
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!isAdmin || !deleteTarget) return;

    if (deleteTarget.usageCount > 0) {
      return;
    }

    setIsDeleting(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const res = await fetch(`/api/verification-talukas/${encodeURIComponent(deleteTarget.id)}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders(),
        },
      });
      const data = await res.json();
      if (!res.ok) {
        // Refresh usage counts in case a record was created concurrently
        await fetchTalukas();
        throw new Error(data.error || 'तालुका हटवता आला नाही.');
      }

      const deletedName = deleteTarget.name;
      setDeleteTarget(null);
      setSuccessMessage(`"${deletedName}" तालुका यशस्वीरित्या हटवला गेला.`);
      await fetchTalukas();
      dispatchVerificationTalukasUpdated({ action: 'delete', name: deletedName });
    } catch (err: any) {
      setErrorMessage(err?.message || 'तालुका हटवताना त्रुटी आली.');
      setDeleteTarget(null);
    } finally {
      setIsDeleting(false);
    }
  };

  if (!isOpen) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[88vh]"
      >
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-blue-700 to-indigo-700 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-white/15">
              <MapPin className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-sm font-black tracking-wide">
                Manage Verification Talukas (तालुका व्यवस्थापन)
              </h2>
              <p className="text-[11px] text-blue-100">
                Add, edit, or safely remove Verification Talukas used across Registration, Renewal & Claim forms
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/15 transition-colors cursor-pointer"
            title="बंद करा (Close)"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Permission Check Banner */}
        {!isAdmin && (
          <div className="mx-5 mt-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
            <span>फक्त Admin वापरकर्ते तालुका यादी बदलू शकतात (Only Admin users can modify Verification Talukas).</span>
          </div>
        )}

        {/* Alerts */}
        {(errorMessage || successMessage) && (
          <div className="px-5 pt-4 space-y-2">
            {errorMessage && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
            )}
            {successMessage && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>{successMessage}</span>
              </div>
            )}
          </div>
        )}

        {/* Add New Taluka Section (Admin Only) */}
        {isAdmin && (
          <form onSubmit={handleAddTaluka} className="px-5 pt-4 pb-3 border-b border-slate-200">
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Add New Taluka (नवीन तालुका जोडा)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newName}
                onChange={(e) => {
                  setNewName(e.target.value);
                  if (errorMessage) setErrorMessage(null);
                }}
                placeholder="उदा. Baramati, Indapur, Maval, Daund..."
                className="flex-1 px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-300 text-xs font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                maxLength={80}
              />
              <button
                type="submit"
                disabled={isAdding || !newName.trim()}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer whitespace-nowrap"
              >
                {isAdding ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                <span>Save</span>
              </button>
            </div>
            {newName.trim() && normalizeDisplayPreview(newName) !== newName.trim() && (
              <p className="text-[10px] text-slate-500 mt-1">
                Formatted as: <strong className="text-slate-700">{normalizeDisplayPreview(newName)}</strong>
              </p>
            )}
          </form>
        )}

        {/* Delete Confirmation / In-Use Protection Panel */}
        {deleteTarget && isAdmin && (
          <div
            className={`mx-5 mt-3 p-3.5 rounded-xl border text-xs space-y-2.5 ${
              deleteTarget.usageCount > 0
                ? 'bg-amber-50 border-amber-300 text-amber-950'
                : 'bg-rose-50 border-rose-200 text-rose-950'
            }`}
          >
            {deleteTarget.usageCount > 0 ? (
              <>
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <div className="font-bold text-amber-900">
                      Cannot Delete "{deleteTarget.name}" — Already In Use
                    </div>
                    <p className="text-[11px] text-amber-800 leading-relaxed">
                      हा तालुका आधीच <strong>{deleteTarget.usageCount}</strong> नोंदींमध्ये वापरलेला आहे
                      (Registrations: {deleteTarget.usageDetails.registrations}, Renewals:{' '}
                      {deleteTarget.usageDetails.renewals}, Claims: {deleteTarget.usageDetails.claims}
                      {deleteTarget.usageDetails.oldClaims > 0
                        ? `, Old Claims: ${deleteTarget.usageDetails.oldClaims}`
                        : ''}
                      {deleteTarget.usageDetails.other > 0
                        ? `, Other: ${deleteTarget.usageDetails.other}`
                        : ''}
                      ). जुन्या नोंदी सुरक्षित ठेवण्यासाठी हा तालुका हटवता येणार नाही.
                    </p>
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(null)}
                    className="px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-amber-900 font-bold text-[11px] hover:bg-amber-100 cursor-pointer"
                  >
                    समजले (Close)
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold text-rose-900">
                      Delete "{deleteTarget.name}"?
                    </div>
                    <p className="text-[11px] text-rose-800 mt-0.5">
                      हा तालुका कोणत्याही नोंदीमध्ये वापरलेला नाही (0 records). तुम्हाला हा तालुका कायमचा हटवायचा आहे का?
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(null)}
                    className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 font-bold text-[11px] hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={isDeleting}
                    onClick={handleConfirmDelete}
                    className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                  >
                    {isDeleting ? <Loader2 className="w-3 h-3 animate-spin" /> : <Trash2 className="w-3 h-3" />}
                    <span>Confirm Delete</span>
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {/* Search & Count */}
        <div className="px-5 py-3 flex items-center justify-between gap-3 bg-slate-50/70 border-b border-slate-200">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="तालुका शोधा (Search Talukas)..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-blue-500"
            />
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-[11px] font-bold text-slate-600 tabular-nums">
              Total: {talukas.length}
            </span>
            <button
              type="button"
              onClick={fetchTalukas}
              className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 cursor-pointer"
              title="Refresh list"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* All Talukas List */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
          {isLoading ? (
            <div className="py-12 flex items-center justify-center gap-2 text-xs text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
              <span>तालुके लोड होत आहेत...</span>
            </div>
          ) : filteredTalukas.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500">
              कोणताही तालुका सापडला नाही (No Talukas found).
            </div>
          ) : (
            filteredTalukas.map((item) => {
              const isEditingThis = editingId === item.id;
              return (
                <div
                  key={item.id}
                  className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-slate-50/80 transition-colors"
                >
                  <div className="flex-1 min-w-0">
                    {isEditingThis ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          autoFocus
                          value={editValue}
                          onChange={(e) => setEditValue(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              void handleSaveEdit(item);
                            } else if (e.key === 'Escape') {
                              setEditingId(null);
                            }
                          }}
                          className="flex-1 px-2.5 py-1.5 rounded-lg bg-white border border-blue-400 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                          maxLength={80}
                        />
                        <button
                          type="button"
                          disabled={isSavingEdit}
                          onClick={() => void handleSaveEdit(item)}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                        >
                          {isSavingEdit ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Check className="w-3 h-3" />
                          )}
                          <span>Save</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-semibold cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div>
                        <div className="text-xs font-bold text-slate-900">{item.name}</div>
                        <div className="text-[10px] text-slate-500 mt-0.5 tabular-nums">
                          {item.usageCount > 0 ? (
                            <span>
                              In use: <strong>{item.usageCount}</strong> record
                              {item.usageCount === 1 ? '' : 's'} (Reg: {item.usageDetails.registrations} ·
                              Ren: {item.usageDetails.renewals} · Clm: {item.usageDetails.claims}
                              {item.usageDetails.oldClaims > 0
                                ? ` · Old: ${item.usageDetails.oldClaims}`
                                : ''}
                              )
                            </span>
                          ) : (
                            <span>0 records linked (Safe to delete)</span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {!isEditingThis && isAdmin && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEditing(item)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-blue-50 hover:border-blue-300 text-slate-700 hover:text-blue-700 text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer"
                        title="Edit Taluka"
                      >
                        <Edit2 className="w-3 h-3" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(null);
                          setErrorMessage(null);
                          setSuccessMessage(null);
                          setDeleteTarget(item);
                        }}
                        className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer ${
                          item.usageCount > 0
                            ? 'border-amber-200 bg-amber-50/70 text-amber-800 hover:bg-amber-100'
                            : 'border-rose-200 bg-white text-rose-700 hover:bg-rose-50'
                        }`}
                        title={
                          item.usageCount > 0
                            ? 'Already in use — click for usage details'
                            : 'Delete Taluka'
                        }
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Delete</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
          <span className="text-[11px] text-slate-500">
            Changes sync immediately across all forms & users.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold cursor-pointer transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
