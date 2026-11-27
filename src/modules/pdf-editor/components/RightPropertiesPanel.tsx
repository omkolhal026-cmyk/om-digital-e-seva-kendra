import React from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Copy,
  Image as ImageIcon,
  Link2,
  Link2Off,
  Lock,
  Trash2,
  Unlock,
  Upload,
  User,
  Layers,
  Eraser,
} from 'lucide-react';
import {
  FONT_OPTIONS,
  INK_COLORS,
  type FontFamilyOption,
  type ImageFit,
  type ImagePreset,
  type PdfField,
  type TextAlign,
} from '../types';

interface RightPropertiesPanelProps {
  fields: PdfField[];
  selectedField: PdfField | null;
  onSelectField: (id: string | null) => void;
  onUpdateField: (id: string, patch: Partial<PdfField>) => void;
  onDeleteField: (id: string) => void;
  onDuplicateField: (id: string) => void;
  onRequestImageUpload: (fieldId: string) => void;
  onClearCustomerFields: () => void;
}

export const RightPropertiesPanel: React.FC<RightPropertiesPanelProps> = ({
  fields,
  selectedField,
  onSelectField,
  onUpdateField,
  onDeleteField,
  onDuplicateField,
  onRequestImageUpload,
  onClearCustomerFields,
}) => {
  const customerFields = fields.filter((f) => f.role === 'customer' && f.type !== 'whiteout');
  const fixedFields = fields.filter((f) => f.role === 'fixed');

  const handleDecimalInput = (
    field: PdfField,
    key: 'x' | 'y' | 'width' | 'height',
    raw: string
  ) => {
    const parsed = parseFloat(raw);
    if (Number.isNaN(parsed)) return;
    const min = key === 'width' || key === 'height' ? 1 : 0;
    const max = 100;
    const clamped = Math.max(min, Math.min(max, Number(parsed.toFixed(2))));
    onUpdateField(field.id, { [key]: clamped });
  };

  if (!selectedField) {
    return (
      <aside className="w-80 shrink-0 bg-white border-l border-slate-200 flex flex-col min-h-0">
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
              Customer Quick Fill
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
              {customerFields.length} customer · {fixedFields.length} fixed
            </p>
          </div>
          {customerFields.length > 0 && (
            <button
              type="button"
              onClick={onClearCustomerFields}
              className="text-[11px] font-semibold text-slate-600 hover:text-red-700 hover:bg-red-50 px-2 py-1 rounded border border-slate-200 transition-colors whitespace-nowrap shrink-0"
              title="Clear customer values while keeping layout & fixed fields"
            >
              Clear Values
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
          {customerFields.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4 text-center space-y-1.5">
              <User className="w-5 h-5 text-slate-400 mx-auto" />
              <p className="text-xs font-semibold text-slate-700">No customer fields yet</p>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Use the top toolbar to place Text, Passport Photo, or Signature fields on the PDF.
                Click any field on the page to edit its styling & exact coordinates.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {customerFields.map((field) => (
                <div
                  key={field.id}
                  className="rounded-lg border border-slate-200 bg-slate-50/60 p-2.5 space-y-1.5 hover:border-blue-300 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectField(field.id)}
                      className="text-left text-[11px] font-semibold text-slate-800 hover:text-blue-700 truncate"
                      title="Click to select field on canvas"
                    >
                      {field.label || (field.type === 'image' ? 'Image Slot' : 'Text Field')}
                    </button>
                    <span className="text-[10px] font-mono tabular-nums text-slate-400 shrink-0">
                      P{field.pageNumber}
                    </span>
                  </div>

                  {field.type === 'text' ? (
                    <textarea
                      rows={Math.min(3, Math.max(1, (field.text || '').split('\n').length))}
                      value={field.text || ''}
                      onChange={(e) => onUpdateField(field.id, { text: e.target.value })}
                      placeholder={`Enter ${field.label || 'value'} (मराठी / English)`}
                      style={{
                        fontFamily: `"${field.fontFamily || 'Noto Sans Devanagari'}", "Noto Sans Devanagari", sans-serif`,
                      }}
                      className="w-full text-xs text-slate-900 bg-white border border-slate-200 rounded px-2 py-1.5 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 resize-y"
                    />
                  ) : (
                    <div className="flex items-center gap-2">
                      {field.imageDataUrl ? (
                        <img
                          src={field.imageDataUrl}
                          alt={field.label}
                          className="w-10 h-12 rounded border border-slate-200 object-cover bg-white shrink-0"
                        />
                      ) : (
                        <div className="w-10 h-12 rounded border border-dashed border-slate-300 bg-white flex items-center justify-center text-slate-400 shrink-0">
                          <ImageIcon className="w-4 h-4" />
                        </div>
                      )}
                      <div className="flex-1 flex flex-col gap-1">
                        <button
                          type="button"
                          onClick={() => onRequestImageUpload(field.id)}
                          className="w-full text-[11px] font-semibold bg-white hover:bg-blue-50 text-blue-700 border border-blue-200 rounded px-2 py-1 flex items-center justify-center gap-1 transition-colors"
                        >
                          <Upload className="w-3 h-3" />
                          <span>{field.imageDataUrl ? 'Replace / Crop' : 'Upload Image'}</span>
                        </button>
                        {field.imageDataUrl && (
                          <button
                            type="button"
                            onClick={() => onUpdateField(field.id, { imageDataUrl: undefined })}
                            className="text-[10px] text-slate-500 hover:text-red-600 text-left"
                          >
                            Remove image
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {fixedFields.length > 0 && (
            <div className="pt-3 border-t border-slate-200 space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <Layers className="w-3.5 h-3.5" />
                <span>Fixed / Common Fields ({fixedFields.length})</span>
              </div>
              <div className="space-y-1">
                {fixedFields.map((field) => (
                  <button
                    key={field.id}
                    type="button"
                    onClick={() => onSelectField(field.id)}
                    className="w-full flex items-center justify-between px-2.5 py-1.5 rounded border border-slate-200 hover:border-emerald-400 hover:bg-emerald-50/40 text-left transition-colors"
                  >
                    <span className="text-xs font-medium text-slate-700 truncate">
                      {field.label || field.text || field.type}
                    </span>
                    <span className="text-[10px] font-mono tabular-nums text-slate-400 shrink-0 ml-2">
                      P{field.pageNumber}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </aside>
    );
  }

  return (
    <aside className="w-80 shrink-0 bg-white border-l border-slate-200 flex flex-col min-h-0">
      {/* Header */}
      <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 truncate">
            {selectedField.type === 'text'
              ? 'Text Field Properties'
              : selectedField.type === 'image'
              ? 'Image Slot Properties'
              : 'Whiteout Box'}
          </h3>
          <p className="text-[11px] text-slate-500 font-mono tabular-nums">
            Page {selectedField.pageNumber}
          </p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onDuplicateField(selectedField.id)}
            className="p-1.5 rounded border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
            title="Duplicate field"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={selectedField.locked}
            onClick={() => onDeleteField(selectedField.id)}
            className="p-1.5 rounded border border-slate-200 text-slate-600 hover:text-red-700 hover:bg-red-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            title={selectedField.locked ? 'Unlock field to delete' : 'Delete field (Del)'}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
        {/* Field Role: Fixed vs Customer */}
        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Field Type (Template Behavior)
          </label>
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => onUpdateField(selectedField.id, { role: 'customer' })}
              className={`py-1.5 px-2 rounded text-xs font-semibold transition-colors whitespace-nowrap ${
                selectedField.role === 'customer'
                  ? 'bg-blue-700 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Customer Field
            </button>
            <button
              type="button"
              onClick={() => onUpdateField(selectedField.id, { role: 'fixed' })}
              className={`py-1.5 px-2 rounded text-xs font-semibold transition-colors whitespace-nowrap ${
                selectedField.role === 'fixed'
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Fixed / Common
            </button>
          </div>
          <p className="text-[10px] text-slate-500">
            {selectedField.role === 'customer'
              ? 'Cleared automatically when you click "Clear Customer Fields" for the next applicant.'
              : 'Kept permanently across customers (e.g., office address, officer stamp, common date).'}
          </p>
        </div>

        {/* Label + Position Lock */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Field Label
            </label>
            <button
              type="button"
              onClick={() => onUpdateField(selectedField.id, { locked: !selectedField.locked })}
              className={`flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold border transition-colors ${
                selectedField.locked
                  ? 'bg-amber-50 text-amber-800 border-amber-300'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {selectedField.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
              <span>{selectedField.locked ? 'Position Locked' : 'Lock Position'}</span>
            </button>
          </div>
          <input
            type="text"
            value={selectedField.label || ''}
            onChange={(e) => onUpdateField(selectedField.id, { label: e.target.value })}
            placeholder="e.g., Applicant Name / अर्जदाराचे नाव"
            className="w-full text-xs text-slate-900 bg-white border border-slate-300 rounded-md px-2.5 py-1.5 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
          />
        </div>

        {/* TEXT-SPECIFIC CONTROLS */}
        {selectedField.type === 'text' && (
          <div className="space-y-3 pt-2 border-t border-slate-200">
            <div className="space-y-1">
              <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Text Content (Marathi / English)
              </label>
              <textarea
                rows={3}
                value={selectedField.text || ''}
                onChange={(e) => onUpdateField(selectedField.id, { text: e.target.value })}
                placeholder="Type text here..."
                style={{
                  fontFamily: `"${selectedField.fontFamily || 'Noto Sans Devanagari'}", "Noto Sans Devanagari", sans-serif`,
                }}
                className="w-full text-sm text-slate-900 bg-white border border-slate-300 rounded-md px-2.5 py-1.5 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 resize-y"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Font Family
              </label>
              <select
                value={selectedField.fontFamily || 'Noto Sans Devanagari'}
                onChange={(e) =>
                  onUpdateField(selectedField.id, {
                    fontFamily: e.target.value as FontFamilyOption,
                  })
                }
                className="w-full text-xs text-slate-900 bg-white border border-slate-300 rounded-md px-2.5 py-1.5 focus:outline-none focus:border-blue-500"
              >
                {FONT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label} ({opt.sample})
                  </option>
                ))}
              </select>
            </div>

            {/* Size + Bold + Align */}
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Font Size (pt)
                </label>
                <div className="flex items-center border border-slate-300 rounded-md overflow-hidden">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateField(selectedField.id, {
                        fontSize: Math.max(6, (selectedField.fontSize || 12) - 1),
                      })
                    }
                    className="px-2 py-1 text-xs font-bold text-slate-700 hover:bg-slate-100"
                  >
                    −
                  </button>
                  <input
                    type="number"
                    min={6}
                    max={48}
                    step={0.5}
                    value={selectedField.fontSize || 12}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      if (!Number.isNaN(v)) {
                        onUpdateField(selectedField.id, {
                          fontSize: Math.max(6, Math.min(48, v)),
                        });
                      }
                    }}
                    className="w-full text-center text-xs font-mono tabular-nums py-1 border-x border-slate-200 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateField(selectedField.id, {
                        fontSize: Math.min(48, (selectedField.fontSize || 12) + 1),
                      })
                    }
                    className="px-2 py-1 text-xs font-bold text-slate-700 hover:bg-slate-100"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Weight & Align
                </label>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onUpdateField(selectedField.id, { bold: !selectedField.bold })}
                    className={`p-1.5 rounded border transition-colors ${
                      selectedField.bold
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                    title="Bold"
                  >
                    <Bold className="w-3.5 h-3.5" />
                  </button>
                  {(['left', 'center', 'right'] as TextAlign[]).map((align) => {
                    const Icon =
                      align === 'left'
                        ? AlignLeft
                        : align === 'center'
                        ? AlignCenter
                        : AlignRight;
                    const active = (selectedField.align || 'left') === align;
                    return (
                      <button
                        key={align}
                        type="button"
                        onClick={() => onUpdateField(selectedField.id, { align })}
                        className={`p-1.5 rounded border transition-colors ${
                          active
                            ? 'bg-blue-700 text-white border-blue-700'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                        }`}
                        title={`Align ${align}`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Ink Color */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Ink Color
              </label>
              <div className="flex items-center gap-2">
                {INK_COLORS.map((c) => {
                  const active = (selectedField.color || '#000000').toLowerCase() === c.value.toLowerCase();
                  return (
                    <button
                      key={c.value}
                      type="button"
                      onClick={() => onUpdateField(selectedField.id, { color: c.value })}
                      className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md border text-[11px] font-medium transition-colors ${
                        active
                          ? 'border-blue-600 bg-blue-50 text-blue-900'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full shrink-0 border border-black/15"
                        style={{ backgroundColor: c.value }}
                      />
                      <span className="truncate">{c.label.split(' ')[1]}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* White Background Toggle */}
            <label className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-slate-200 bg-slate-50/70 cursor-pointer">
              <div>
                <div className="text-xs font-semibold text-slate-800">White Background</div>
                <div className="text-[10px] text-slate-500">
                  Covers printed dots/lines beneath this text
                </div>
              </div>
              <input
                type="checkbox"
                checked={Boolean(selectedField.whiteBg)}
                onChange={(e) => onUpdateField(selectedField.id, { whiteBg: e.target.checked })}
                className="w-4 h-4 accent-blue-700 rounded"
              />
            </label>
          </div>
        )}

        {/* IMAGE-SPECIFIC CONTROLS */}
        {selectedField.type === 'image' && (
          <div className="space-y-3 pt-2 border-t border-slate-200">
            <div className="flex items-center gap-3 p-2.5 rounded-lg border border-slate-200 bg-slate-50">
              {selectedField.imageDataUrl ? (
                <img
                  src={selectedField.imageDataUrl}
                  alt={selectedField.label}
                  className="w-14 h-16 rounded border border-slate-300 object-contain bg-white shrink-0"
                />
              ) : (
                <div className="w-14 h-16 rounded border border-dashed border-slate-300 bg-white flex items-center justify-center text-slate-400 shrink-0">
                  <ImageIcon className="w-5 h-5" />
                </div>
              )}
              <div className="flex-1 space-y-1.5">
                <button
                  type="button"
                  onClick={() => onRequestImageUpload(selectedField.id)}
                  className="w-full py-1.5 px-2.5 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{selectedField.imageDataUrl ? 'Swap / Crop Image' : 'Upload Image'}</span>
                </button>
                {selectedField.imageDataUrl && (
                  <button
                    type="button"
                    onClick={() => onUpdateField(selectedField.id, { imageDataUrl: undefined })}
                    className="w-full py-1 px-2 rounded text-[11px] font-medium text-red-700 hover:bg-red-50 border border-red-200 transition-colors"
                  >
                    Clear Image
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Image Preset
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: 'passport', label: 'Passport Photo' },
                    { id: 'signature', label: 'Signature' },
                    { id: 'stamp', label: 'Office Stamp' },
                    { id: 'custom', label: 'Custom Image' },
                  ] as { id: ImagePreset; label: string }[]
                ).map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      onUpdateField(selectedField.id, {
                        imagePreset: preset.id,
                        imageFit: preset.id === 'passport' ? 'cover' : 'contain',
                      })
                    }
                    className={`py-1.5 px-2 rounded border text-[11px] font-semibold transition-colors ${
                      (selectedField.imagePreset || 'passport') === preset.id
                        ? 'border-blue-600 bg-blue-50 text-blue-900'
                        : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Image Fit Mode
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: 'cover', label: 'Fill Box (Cover)' },
                    { id: 'contain', label: 'Fit Inside (Contain)' },
                  ] as { id: ImageFit; label: string }[]
                ).map((fit) => (
                  <button
                    key={fit.id}
                    type="button"
                    onClick={() => onUpdateField(selectedField.id, { imageFit: fit.id })}
                    className={`py-1.5 px-2 rounded border text-[11px] font-semibold transition-colors ${
                      (selectedField.imageFit || 'cover') === fit.id
                        ? 'border-blue-600 bg-blue-50 text-blue-900'
                        : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {fit.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                onUpdateField(selectedField.id, { aspectLocked: !selectedField.aspectLocked })
              }
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg border text-xs font-semibold transition-colors ${
                selectedField.aspectLocked
                  ? 'border-blue-300 bg-blue-50/70 text-blue-900'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <span className="flex items-center gap-1.5">
                {selectedField.aspectLocked ? (
                  <Link2 className="w-3.5 h-3.5" />
                ) : (
                  <Link2Off className="w-3.5 h-3.5" />
                )}
                <span>Lock Aspect Ratio on Resize</span>
              </span>
              <span className="text-[10px] font-mono">
                {selectedField.aspectLocked ? 'ON' : 'OFF'}
              </span>
            </button>
          </div>
        )}

        {/* WHITEOUT INFO */}
        {selectedField.type === 'whiteout' && (
          <div className="p-2.5 rounded-lg border border-slate-200 bg-slate-50 flex items-start gap-2 text-xs text-slate-600">
            <Eraser className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
            <span>
              Covers unwanted printed text or lines on the PDF with a clean opaque white rectangle.
            </span>
          </div>
        )}

        {/* EXACT DIMENSIONS & POSITION (%) */}
        <div className="space-y-2 pt-2 border-t border-slate-200">
          <div className="flex items-center justify-between">
            <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Box Dimensions & Position (%)
            </label>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <span className="text-[10px] font-medium text-slate-500 block mb-0.5">Width (%)</span>
              <input
                type="number"
                step="0.05"
                min="1"
                max="100"
                disabled={selectedField.locked}
                value={selectedField.width}
                onChange={(e) => handleDecimalInput(selectedField, 'width', e.target.value)}
                className="w-full text-xs font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded px-2 py-1.5 disabled:bg-slate-100 disabled:text-slate-500 focus:outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <span className="text-[10px] font-medium text-slate-500 block mb-0.5">Height (%)</span>
              <input
                type="number"
                step="0.05"
                min="1"
                max="100"
                disabled={selectedField.locked}
                value={selectedField.height}
                onChange={(e) => handleDecimalInput(selectedField, 'height', e.target.value)}
                className="w-full text-xs font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded px-2 py-1.5 disabled:bg-slate-100 disabled:text-slate-500 focus:outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <span className="text-[10px] font-medium text-slate-500 block mb-0.5">Left X (%)</span>
              <input
                type="number"
                step="0.05"
                min="0"
                max="100"
                disabled={selectedField.locked}
                value={selectedField.x}
                onChange={(e) => handleDecimalInput(selectedField, 'x', e.target.value)}
                className="w-full text-xs font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded px-2 py-1.5 disabled:bg-slate-100 disabled:text-slate-500 focus:outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <span className="text-[10px] font-medium text-slate-500 block mb-0.5">Top Y (%)</span>
              <input
                type="number"
                step="0.05"
                min="0"
                max="100"
                disabled={selectedField.locked}
                value={selectedField.y}
                onChange={(e) => handleDecimalInput(selectedField, 'y', e.target.value)}
                className="w-full text-xs font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded px-2 py-1.5 disabled:bg-slate-100 disabled:text-slate-500 focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>
          <p className="text-[10px] text-slate-400 font-mono">
            Arrow keys: nudge 1px · Shift+Arrow: 5px · Esc: deselect
          </p>
        </div>
      </div>
    </aside>
  );
};
