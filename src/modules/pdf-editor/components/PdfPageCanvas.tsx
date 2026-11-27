import React, { useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist/types/src/display/api';
import { Lock, ImagePlus, Upload } from 'lucide-react';
import type { PageMetrics, PdfField, ToolMode } from '../types';

interface PdfPageCanvasProps {
  pdfDoc: PDFDocumentProxy;
  pageNumber: number;
  zoom: number;
  tool: ToolMode;
  fields: PdfField[];
  selectedFieldId: string | null;
  editingFieldId: string | null;
  onSelectField: (id: string | null) => void;
  onStartEditingField: (id: string | null) => void;
  onUpdateField: (id: string, patch: Partial<PdfField>) => void;
  onCreateFieldAt: (pageNumber: number, xPct: number, yPct: number, tool: ToolMode) => void;
  onRequestImageUpload: (fieldId: string) => void;
  onPageMetrics: (metrics: PageMetrics) => void;
}

type ResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

interface DragSession {
  mode: 'move' | 'resize';
  fieldId: string;
  handle?: ResizeHandle;
  startClientX: number;
  startClientY: number;
  startX: number;
  startY: number;
  startW: number;
  startH: number;
  aspectLocked: boolean;
  pageWidthPx: number;
  pageHeightPx: number;
}

const MIN_SIZE_PCT = 1.5;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

export const PdfPageCanvas: React.FC<PdfPageCanvasProps> = ({
  pdfDoc,
  pageNumber,
  zoom,
  tool,
  fields,
  selectedFieldId,
  editingFieldId,
  onSelectField,
  onStartEditingField,
  onUpdateField,
  onCreateFieldAt,
  onRequestImageUpload,
  onPageMetrics,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const [pageSizePx, setPageSizePx] = useState<{ width: number; height: number }>({
    width: 794,
    height: 1123,
  });
  const [pageWidthPt, setPageWidthPt] = useState<number>(595);
  const [isRendering, setIsRendering] = useState<boolean>(true);
  const dragRef = useRef<DragSession | null>(null);

  useEffect(() => {
    let cancelled = false;
    let renderTask: any = null;

    async function renderPage() {
      try {
        setIsRendering(true);
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled) return;

        const baseViewport = page.getViewport({ scale: 1 });
        setPageWidthPt(baseViewport.width);
        onPageMetrics({
          pageNumber,
          widthPt: baseViewport.width,
          heightPt: baseViewport.height,
          rotation: page.rotate || 0,
        });

        // Base display width ~794px at 100% zoom for crisp readability
        const cssScale = (794 / Math.max(1, baseViewport.width)) * zoom;
        const cssViewport = page.getViewport({ scale: cssScale });
        const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
        const renderViewport = page.getViewport({ scale: cssScale * dpr });

        const cssW = Math.round(cssViewport.width);
        const cssH = Math.round(cssViewport.height);
        setPageSizePx({ width: cssW, height: cssH });

        const canvas = canvasRef.current;
        if (!canvas || cancelled) return;

        canvas.width = Math.max(1, Math.round(renderViewport.width));
        canvas.height = Math.max(1, Math.round(renderViewport.height));
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        renderTask = page.render({
          canvasContext: ctx,
          viewport: renderViewport,
          canvas,
        } as any);

        await renderTask.promise;
        if (!cancelled) {
          setIsRendering(false);
        }
      } catch (err: any) {
        if (err?.name !== 'RenderingCancelledException' && !cancelled) {
          setIsRendering(false);
        }
      }
    }

    renderPage();
    return () => {
      cancelled = true;
      try {
        if (renderTask && typeof renderTask.cancel === 'function') {
          renderTask.cancel();
        }
      } catch {
        // ignore cancel error
      }
    };
  }, [pdfDoc, pageNumber, zoom, onPageMetrics]);

  // Global pointer drag/resize handling
  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      e.preventDefault();

      const dxPct = ((e.clientX - drag.startClientX) / drag.pageWidthPx) * 100;
      const dyPct = ((e.clientY - drag.startClientY) / drag.pageHeightPx) * 100;

      if (drag.mode === 'move') {
        const nextX = clamp(drag.startX + dxPct, 0, Math.max(0, 100 - drag.startW));
        const nextY = clamp(drag.startY + dyPct, 0, Math.max(0, 100 - drag.startH));
        onUpdateField(drag.fieldId, {
          x: round2(nextX),
          y: round2(nextY),
        });
        return;
      }

      // Resize
      const h = drag.handle!;
      let x = drag.startX;
      let y = drag.startY;
      let w = drag.startW;
      let ht = drag.startH;

      const isCorner = h === 'nw' || h === 'ne' || h === 'sw' || h === 'se';
      const rightEdge = drag.startX + drag.startW;
      const bottomEdge = drag.startY + drag.startH;

      if (h.includes('e')) {
        w = clamp(drag.startW + dxPct, MIN_SIZE_PCT, 100 - drag.startX);
      }
      if (h.includes('w')) {
        const newX = clamp(drag.startX + dxPct, 0, rightEdge - MIN_SIZE_PCT);
        w = rightEdge - newX;
        x = newX;
      }
      if (h.includes('s')) {
        ht = clamp(drag.startH + dyPct, MIN_SIZE_PCT, 100 - drag.startY);
      }
      if (h.includes('n')) {
        const newY = clamp(drag.startY + dyPct, 0, bottomEdge - MIN_SIZE_PCT);
        ht = bottomEdge - newY;
        y = newY;
      }

      // Maintain visual aspect ratio on corner resize if locked
      if (isCorner && drag.aspectLocked && drag.startW > 0 && drag.startH > 0) {
        const startRatioPct = drag.startW / drag.startH;
        const proposedH = w / startRatioPct;
        if (h === 'se') {
          ht = clamp(proposedH, MIN_SIZE_PCT, 100 - y);
          w = ht * startRatioPct;
        } else if (h === 'sw') {
          ht = clamp(proposedH, MIN_SIZE_PCT, 100 - y);
          w = ht * startRatioPct;
          x = clamp(rightEdge - w, 0, rightEdge - MIN_SIZE_PCT);
        } else if (h === 'ne') {
          ht = clamp(proposedH, MIN_SIZE_PCT, bottomEdge);
          w = ht * startRatioPct;
          y = clamp(bottomEdge - ht, 0, bottomEdge - MIN_SIZE_PCT);
        } else if (h === 'nw') {
          ht = clamp(proposedH, MIN_SIZE_PCT, bottomEdge);
          w = ht * startRatioPct;
          x = clamp(rightEdge - w, 0, rightEdge - MIN_SIZE_PCT);
          y = clamp(bottomEdge - ht, 0, bottomEdge - MIN_SIZE_PCT);
        }
      }

      onUpdateField(drag.fieldId, {
        x: round2(x),
        y: round2(y),
        width: round2(w),
        height: round2(ht),
      });
    };

    const handlePointerUp = () => {
      dragRef.current = null;
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: false });
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [onUpdateField]);

  const handleOverlayMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target !== overlayRef.current) return;

    if (tool === 'select') {
      onSelectField(null);
      onStartEditingField(null);
      return;
    }

    const rect = overlayRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const xPct = clamp(((e.clientX - rect.left) / rect.width) * 100, 0, 96);
    const yPct = clamp(((e.clientY - rect.top) / rect.height) * 100, 0, 96);
    onCreateFieldAt(pageNumber, round2(xPct), round2(yPct), tool);
  };

  const startMove = (e: React.PointerEvent, field: PdfField) => {
    e.stopPropagation();
    onSelectField(field.id);
    if (editingFieldId && editingFieldId !== field.id) {
      onStartEditingField(null);
    }
    if (field.locked || editingFieldId === field.id) return;

    const rect = overlayRef.current?.getBoundingClientRect();
    if (!rect) return;
    dragRef.current = {
      mode: 'move',
      fieldId: field.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startX: field.x,
      startY: field.y,
      startW: field.width,
      startH: field.height,
      aspectLocked: Boolean(field.aspectLocked),
      pageWidthPx: rect.width,
      pageHeightPx: rect.height,
    };
  };

  const startResize = (e: React.PointerEvent, field: PdfField, handle: ResizeHandle) => {
    e.stopPropagation();
    e.preventDefault();
    if (field.locked) return;
    const rect = overlayRef.current?.getBoundingClientRect();
    if (!rect) return;

    dragRef.current = {
      mode: 'resize',
      fieldId: field.id,
      handle,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startX: field.x,
      startY: field.y,
      startW: field.width,
      startH: field.height,
      aspectLocked: Boolean(field.aspectLocked),
      pageWidthPx: rect.width,
      pageHeightPx: rect.height,
    };
  };

  // Sort strictly: whiteout -> image -> text so overlays match export z-order
  const orderedFields = [...fields].sort((a, b) => {
    const rank = { whiteout: 0, image: 1, text: 2 } as const;
    return rank[a.type] - rank[b.type];
  });

  const pxPerPt = pageSizePx.width / Math.max(1, pageWidthPt);

  const cursorClass =
    tool === 'select'
      ? 'cursor-default'
      : 'cursor-crosshair';

  const resizeHandles: { key: ResizeHandle; className: string }[] = [
    { key: 'nw', className: '-top-1.5 -left-1.5 cursor-nwse-resize' },
    { key: 'n', className: '-top-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize' },
    { key: 'ne', className: '-top-1.5 -right-1.5 cursor-nesw-resize' },
    { key: 'e', className: 'top-1/2 -right-1.5 -translate-y-1/2 cursor-ew-resize' },
    { key: 'se', className: '-bottom-1.5 -right-1.5 cursor-nwse-resize' },
    { key: 's', className: '-bottom-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize' },
    { key: 'sw', className: '-bottom-1.5 -left-1.5 cursor-nesw-resize' },
    { key: 'w', className: 'top-1/2 -left-1.5 -translate-y-1/2 cursor-ew-resize' },
  ];

  return (
    <div className="flex flex-col items-center">
      <div className="mb-1.5 flex items-center justify-between w-full max-w-full px-1 text-[11px] font-medium text-slate-500">
        <span className="font-mono tabular-nums">Page {pageNumber}</span>
        <span className="font-mono tabular-nums">{fields.length} field{fields.length === 1 ? '' : 's'}</span>
      </div>

      <div
        className="relative bg-white shadow-md ring-1 ring-slate-300/80 select-none"
        style={{ width: pageSizePx.width, height: pageSizePx.height }}
      >
        <canvas
          ref={canvasRef}
          className="block w-full h-full pointer-events-none"
        />

        {isRendering && (
          <div className="absolute inset-0 bg-white/60 flex items-center justify-center pointer-events-none">
            <span className="text-xs font-medium text-slate-500">Rendering page {pageNumber}...</span>
          </div>
        )}

        {/* Interactive Overlay Layer */}
        <div
          ref={overlayRef}
          onMouseDown={handleOverlayMouseDown}
          className={`absolute inset-0 ${cursorClass}`}
        >
          {orderedFields.map((field) => {
            const isSelected = field.id === selectedFieldId;
            const isEditing = field.id === editingFieldId;
            const isFixed = field.role === 'fixed';

            const borderStyle = isSelected
              ? isFixed
                ? 'ring-2 ring-emerald-600 bg-emerald-50/10'
                : 'ring-2 ring-blue-600 bg-blue-50/10'
              : field.type === 'whiteout'
              ? 'hover:ring-1 hover:ring-slate-400'
              : isFixed
              ? 'ring-1 ring-emerald-500/35 hover:ring-emerald-600/80'
              : 'ring-1 ring-blue-500/35 hover:ring-blue-600/80';

            const scaledFontPx = Math.max(7, (field.fontSize || 12) * pxPerPt);

            return (
              <div
                key={field.id}
                onPointerDown={(e) => startMove(e, field)}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  onSelectField(field.id);
                  if (field.type === 'text') {
                    onStartEditingField(field.id);
                  } else if (field.type === 'image') {
                    onRequestImageUpload(field.id);
                  }
                }}
                style={{
                  left: `${field.x}%`,
                  top: `${field.y}%`,
                  width: `${field.width}%`,
                  height: `${field.height}%`,
                }}
                className={`absolute group transition-shadow ${borderStyle} ${
                  field.locked ? 'cursor-default' : isEditing ? 'cursor-text' : 'cursor-move'
                }`}
              >
                {/* Floating mini tag on selected field */}
                {isSelected && (
                  <div
                    className={`absolute -top-5 left-0 flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-semibold text-white whitespace-nowrap pointer-events-none rounded-t ${
                      isFixed ? 'bg-emerald-700' : 'bg-blue-700'
                    }`}
                  >
                    {field.locked && <Lock className="w-2.5 h-2.5" />}
                    <span className="max-w-[160px] truncate">{field.label || field.type}</span>
                    <span className="opacity-75 font-mono text-[9px]">
                      · {isFixed ? 'Fixed' : 'Customer'}
                    </span>
                  </div>
                )}

                {/* Field Content Rendering */}
                {field.type === 'whiteout' && (
                  <div
                    className="w-full h-full"
                    style={{ backgroundColor: field.whiteoutColor || '#FFFFFF' }}
                  />
                )}

                {field.type === 'image' && (
                  <div className="w-full h-full overflow-hidden flex items-center justify-center relative">
                    {field.imageDataUrl ? (
                      <img
                        src={field.imageDataUrl}
                        alt={field.label || 'Uploaded image'}
                        draggable={false}
                        className={`w-full h-full pointer-events-none ${
                          field.imageFit === 'contain' ? 'object-contain' : 'object-cover'
                        }`}
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectField(field.id);
                          onRequestImageUpload(field.id);
                        }}
                        className="w-full h-full flex flex-col items-center justify-center gap-1 bg-blue-50/70 hover:bg-blue-100/80 border border-dashed border-blue-400 text-blue-700 p-1 text-center transition-colors"
                      >
                        <ImagePlus className="w-4 h-4 shrink-0" />
                        <span className="text-[10px] font-semibold leading-tight">
                          {field.imagePreset === 'passport'
                            ? 'Upload Photo'
                            : field.imagePreset === 'stamp'
                            ? 'Upload Stamp'
                            : 'Upload Sign'}
                        </span>
                      </button>
                    )}

                    {/* Quick Replace button on selected filled image */}
                    {isSelected && field.imageDataUrl && (
                      <button
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          onRequestImageUpload(field.id);
                        }}
                        className="absolute bottom-1 right-1 bg-slate-900/85 hover:bg-slate-900 text-white text-[10px] font-medium px-1.5 py-0.5 rounded flex items-center gap-1 shadow"
                        title="Replace / Crop Image"
                      >
                        <Upload className="w-2.5 h-2.5" />
                        <span>Replace</span>
                      </button>
                    )}
                  </div>
                )}

                {field.type === 'text' && (
                  <div
                    className="w-full h-full overflow-hidden"
                    style={{
                      backgroundColor: field.whiteBg ? '#FFFFFF' : 'transparent',
                    }}
                  >
                    {isEditing ? (
                      <textarea
                        autoFocus
                        value={field.text || ''}
                        onPointerDown={(e) => e.stopPropagation()}
                        onChange={(e) => onUpdateField(field.id, { text: e.target.value })}
                        onBlur={() => onStartEditingField(null)}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') {
                            e.stopPropagation();
                            onStartEditingField(null);
                          }
                        }}
                        placeholder={field.label || 'Type Marathi / English...'}
                        style={{
                          fontFamily: `"${field.fontFamily || 'Noto Sans Devanagari'}", "Noto Sans Devanagari", sans-serif`,
                          fontSize: `${scaledFontPx}px`,
                          fontWeight: field.bold ? 700 : 400,
                          color: field.color || '#000000',
                          textAlign: field.align || 'left',
                          lineHeight: 1.32,
                          padding: `${Math.max(1, 1.5 * pxPerPt)}px ${Math.max(2, 2 * pxPerPt)}px`,
                        }}
                        className="w-full h-full resize-none border-0 outline-none bg-white/85"
                      />
                    ) : (
                      <div
                        style={{
                          fontFamily: `"${field.fontFamily || 'Noto Sans Devanagari'}", "Noto Sans Devanagari", sans-serif`,
                          fontSize: `${scaledFontPx}px`,
                          fontWeight: field.bold ? 700 : 400,
                          color: field.text ? field.color || '#000000' : '#94A3B8',
                          textAlign: field.align || 'left',
                          lineHeight: 1.32,
                          padding: `${Math.max(1, 1.5 * pxPerPt)}px ${Math.max(2, 2 * pxPerPt)}px`,
                          whiteSpace: 'pre-wrap',
                          wordBreak: 'break-word',
                        }}
                        className="w-full h-full pointer-events-none select-none"
                      >
                        {field.text || `[${field.label || 'Double-click to type'}]`}
                      </div>
                    )}
                  </div>
                )}

                {/* 8 Resize Handles when selected & unlocked */}
                {isSelected && !field.locked && !isEditing && (
                  <>
                    {resizeHandles.map((rh) => (
                      <div
                        key={rh.key}
                        onPointerDown={(e) => startResize(e, field, rh.key)}
                        className={`absolute w-2.5 h-2.5 bg-white border-2 rounded-xs z-20 ${
                          isFixed ? 'border-emerald-700' : 'border-blue-700'
                        } ${rh.className}`}
                      />
                    ))}
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
