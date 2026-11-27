import React, { useState } from 'react';
import { AlertTriangle, Loader2, Save, X } from 'lucide-react';

interface SaveProjectModalProps {
  mode: 'save' | 'copy';
  initialName: string;
  initialDescription: string;
  isSaving?: boolean;
  onConfirm: (name: string, description: string) => void | Promise<void>;
  onCancel: () => void;
}

export const SaveProjectModal: React.FC<SaveProjectModalProps> = ({
  mode,
  initialName,
  initialDescription,
  isSaving = false,
  onConfirm,
  onCancel,
}) => {
  const [name, setName] = useState(
    mode === 'copy' && initialName ? `${initialName} (Copy)` : initialName
  );
  const [description, setDescription] = useState(initialDescription);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    const trimmed = name.trim();
    if (!trimmed) return;
    void onConfirm(trimmed, description.trim());
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden"
      >
        <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Save className="w-4 h-4 text-blue-700" />
            <h3 className="text-sm font-bold text-slate-900">
              {mode === 'copy' ? 'Save Project As Copy' : 'Save Form Project'}
            </h3>
          </div>
          <button
            type="button"
            disabled={isSaving}
            onClick={onCancel}
            className="p-1 rounded text-slate-500 hover:bg-slate-200 disabled:opacity-40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">
              Project Name <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              autoFocus
              required
              disabled={isSaving}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., MBOCWW Registration Form / कामगार नोंदणी अर्ज"
              className="w-full text-sm text-slate-900 bg-white border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 disabled:bg-slate-50"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">Notes (Optional)</label>
            <textarea
              rows={2}
              disabled={isSaving}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short description of fixed/customer fields..."
              className="w-full text-xs text-slate-900 bg-white border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:border-blue-500 resize-none disabled:bg-slate-50"
            />
          </div>
        </div>

        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={isSaving}
            onClick={onCancel}
            className="px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 text-xs font-semibold text-slate-700"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!name.trim() || isSaving}
            className="px-4 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5"
          >
            {isSaving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            <span>
              {isSaving ? 'Saving...' : mode === 'copy' ? 'Save Copy' : 'Save Project'}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
};

interface UnsavedChangesModalProps {
  actionLabel: string;
  onSaveAndContinue: () => void;
  onDiscardAndContinue: () => void;
  onCancel: () => void;
}

export const UnsavedChangesModal: React.FC<UnsavedChangesModalProps> = ({
  actionLabel,
  onSaveAndContinue,
  onDiscardAndContinue,
  onCancel,
}) => {
  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden">
        <div className="p-5 flex items-start gap-3">
          <div className="p-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-700 shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-slate-900">Unsaved Changes</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              You have unsaved edits in the current form. Would you like to save before{' '}
              <span className="font-semibold text-slate-800">{actionLabel}</span>?
            </p>
          </div>
        </div>

        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onDiscardAndContinue}
            className="px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-xs font-semibold text-red-700"
          >
            Discard
          </button>
          <button
            type="button"
            onClick={onSaveAndContinue}
            className="px-3.5 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold"
          >
            Save & Continue
          </button>
        </div>
      </div>
    </div>
  );
};
