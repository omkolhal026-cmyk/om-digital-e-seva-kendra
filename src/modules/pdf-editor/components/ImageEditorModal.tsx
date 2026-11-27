import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Crop,
  Lock,
  RotateCcw,
  RotateCw,
  Sparkles,
  Sun,
  Unlock,
  User,
  X,
  ZoomIn,
  Stamp,
  RefreshCw,
} from 'lucide-react';
import type { ImageFit, ImagePreset } from '../types';
import {
  cleanSignatureOrStamp,
  exportCroppedPassportPhoto,
  loadImageFromDataUrl,
  type NormalizedCropRect,
} from '../utils/imageProcessor';

interface ImageEditorModalProps {
  sourceDataUrl: string;
  initialMode: 'passport' | 'signature';
  targetAspectRatio: number; // physical widthPt / heightPt of target PDF box
  fieldLabel: string;
  onApply: (result: { dataUrl: string; fit: ImageFit; preset: ImagePreset }) => void;
  onCancel: () => void;
}

type CornerHandle = 'nw' | 'ne' | 'sw' | 'se';

interface CropDragState {
  type: 'move' | 'resize';
  corner?: CornerHandle;
  startClientX: number;
  startClientY: number;
  startCrop: NormalizedCropRect;
  imgRect: { left: number; top: number; width: number; height: number };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function buildSmartInitialCrop(
  imgW: number,
  imgH: number,
  targetAspect: number,
  lockAspect: boolean
): NormalizedCropRect {
  if (!lockAspect) {
    return { x: 0.06, y: 0.06, width: 0.88, height: 0.88 };
  }
  const imgAspect = imgW / Math.max(1, imgH);
  let w: number;
  let h: number;

  if (imgAspect > targetAspect) {
    // Wider than target: fit height ~86%
    h = 0.86;
    w = (h * targetAspect) / imgAspect;
  } else {
    // Taller than target: fit width ~86%
    w = 0.86;
    h = (w * imgAspect) / targetAspect;
  }

  w = clamp(w, 0.15, 0.96);
  h = clamp(h, 0.15, 0.96);

  // Smart upper-center framing so head/face is framed naturally
  const x = (1 - w) / 2;
  const y = Math.min(1 - h, Math.max(0.03, (1 - h) * 0.25));
  return { x, y, width: w, height: h };
}

export const ImageEditorModal: React.FC<ImageEditorModalProps> = ({
  sourceDataUrl,
  initialMode,
  targetAspectRatio,
  fieldLabel,
  onApply,
  onCancel,
}) => {
  const [activeTab, setActiveTab] = useState<'passport' | 'signature'>(initialMode);
  const [sourceImage, setSourceImage] = useState<HTMLImageElement | null>(null);
  const [rotationDeg, setRotationDeg] = useState<0 | 90 | 180 | 270>(0);
  const [lockAspect, setLockAspect] = useState<boolean>(true);
  const [zoom, setZoom] = useState<number>(1);
  const [brightness, setBrightness] = useState<number>(0);
  const [showGuide, setShowGuide] = useState<boolean>(true);
  const [crop, setCrop] = useState<NormalizedCropRect>({
    x: 0.1,
    y: 0.08,
    width: 0.8,
    height: 0.8,
  });

  // Signature / Stamp Cleaner State
  const [sigThreshold, setSigThreshold] = useState<number>(202);
  const [sigFeather, setSigFeather] = useState<number>(34);
  const [sigInkBoost, setSigInkBoost] = useState<number>(18);
  const [sigAutoTrim, setSigAutoTrim] = useState<boolean>(true);
  const [cleanedPreviewUrl, setCleanedPreviewUrl] = useState<string>('');

  // Preview of rotated source for crop stage
  const [rotatedPreviewUrl, setRotatedPreviewUrl] = useState<string>('');
  const [rotatedDims, setRotatedDims] = useState<{ w: number; h: number }>({ w: 800, h: 1000 });
  const [passportLivePreviewUrl, setPassportLivePreviewUrl] = useState<string>('');

  const stageRef = useRef<HTMLDivElement | null>(null);
  const imgBoxRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<CropDragState | null>(null);

  const safeTargetAspect = useMemo(
    () => clamp(targetAspectRatio || 0.78, 0.3, 3.0),
    [targetAspectRatio]
  );

  // Load source image
  useEffect(() => {
    let mounted = true;
    loadImageFromDataUrl(sourceDataUrl)
      .then((img) => {
        if (mounted) setSourceImage(img);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [sourceDataUrl]);

  // Build rotated display image when source or rotation changes
  useEffect(() => {
    if (!sourceImage) return;
    const natW = sourceImage.naturalWidth || sourceImage.width;
    const natH = sourceImage.naturalHeight || sourceImage.height;
    const swap = rotationDeg === 90 || rotationDeg === 270;
    const rotW = swap ? natH : natW;
    const rotH = swap ? natW : natH;
    setRotatedDims({ w: rotW, h: rotH });

    const maxPreview = 1200;
    const scale = Math.max(rotW, rotH) > maxPreview ? maxPreview / Math.max(rotW, rotH) : 1;
    const cw = Math.max(1, Math.round(rotW * scale));
    const ch = Math.max(1, Math.round(rotH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.save();
      ctx.translate(cw / 2, ch / 2);
      ctx.rotate((rotationDeg * Math.PI) / 180);
      ctx.drawImage(
        sourceImage,
        -(natW * scale) / 2,
        -(natH * scale) / 2,
        natW * scale,
        natH * scale
      );
      ctx.restore();
      setRotatedPreviewUrl(canvas.toDataURL('image/jpeg', 0.92));
    }
    canvas.width = 0;
    canvas.height = 0;

    setCrop(buildSmartInitialCrop(rotW, rotH, safeTargetAspect, lockAspect));
  }, [sourceImage, rotationDeg, safeTargetAspect]);

  // Live passport preview (debounced slightly via RAF)
  useEffect(() => {
    if (activeTab !== 'passport' || !sourceImage) return;
    const timer = window.setTimeout(() => {
      const url = exportCroppedPassportPhoto({
        sourceImage,
        rotationDeg,
        crop,
        brightness,
      });
      setPassportLivePreviewUrl(url);
    }, 60);
    return () => window.clearTimeout(timer);
  }, [activeTab, sourceImage, rotationDeg, crop, brightness]);

  // Live signature/stamp cleaner preview
  useEffect(() => {
    if (activeTab !== 'signature' || !sourceImage) return;
    const timer = window.setTimeout(() => {
      const url = cleanSignatureOrStamp(sourceImage, {
        threshold: sigThreshold,
        feather: sigFeather,
        rotationDeg,
        inkBoost: sigInkBoost,
        autoTrim: sigAutoTrim,
      });
      setCleanedPreviewUrl(url);
    }, 60);
    return () => window.clearTimeout(timer);
  }, [activeTab, sourceImage, sigThreshold, sigFeather, sigInkBoost, sigAutoTrim, rotationDeg]);

  // Adjust crop when toggling lockAspect ON
  const handleToggleLockAspect = (nextLock: boolean) => {
    setLockAspect(nextLock);
    if (nextLock) {
      setCrop((prev) => {
        const imgAspect = rotatedDims.w / Math.max(1, rotatedDims.h);
        const cx = prev.x + prev.width / 2;
        const cy = prev.y + prev.height / 2;
        let w = prev.width;
        let h = (w * imgAspect) / safeTargetAspect;
        if (h > 0.96) {
          h = 0.96;
          w = (h * safeTargetAspect) / imgAspect;
        }
        const x = clamp(cx - w / 2, 0, 1 - w);
        const y = clamp(cy - h / 2, 0, 1 - h);
        return { x, y, width: w, height: h };
      });
    }
  };

  const handleReset = () => {
    setRotationDeg(0);
    setZoom(1);
    setBrightness(0);
    setLockAspect(true);
    setCrop(buildSmartInitialCrop(rotatedDims.w, rotatedDims.h, safeTargetAspect, true));
  };

  const handleApply = useCallback(() => {
    if (!sourceImage) return;
    if (activeTab === 'passport') {
      const dataUrl = exportCroppedPassportPhoto({
        sourceImage,
        rotationDeg,
        crop,
        brightness,
      });
      onApply({
        dataUrl,
        fit: lockAspect ? 'cover' : 'contain',
        preset: 'passport',
      });
    } else {
      const dataUrl = cleanSignatureOrStamp(sourceImage, {
        threshold: sigThreshold,
        feather: sigFeather,
        rotationDeg,
        inkBoost: sigInkBoost,
        autoTrim: sigAutoTrim,
      });
      onApply({
        dataUrl,
        fit: 'contain',
        preset: initialMode === 'signature' ? 'signature' : 'stamp',
      });
    }
  }, [
    sourceImage,
    activeTab,
    rotationDeg,
    crop,
    brightness,
    lockAspect,
    sigThreshold,
    sigFeather,
    sigInkBoost,
    sigAutoTrim,
    initialMode,
    onApply,
  ]);

  // Keyboard shortcuts: Enter to apply, Escape to cancel
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
      } else if (e.key === 'Enter' && !(e.target instanceof HTMLInputElement)) {
        e.preventDefault();
        handleApply();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleApply, onCancel]);

  // Pointer drag/resize inside dark crop workspace
  const onCropPointerDown = (e: React.PointerEvent, type: 'move' | 'resize', corner?: CornerHandle) => {
    e.stopPropagation();
    e.preventDefault();
    const boxEl = imgBoxRef.current;
    if (!boxEl) return;
    const rect = boxEl.getBoundingClientRect();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);

    dragRef.current = {
      type,
      corner,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startCrop: { ...crop },
      imgRect: {
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
      },
    };
  };

  const onCropPointerMove = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag) return;
    e.preventDefault();

    const dx = (e.clientX - drag.startClientX) / Math.max(1, drag.imgRect.width);
    const dy = (e.clientY - drag.startClientY) / Math.max(1, drag.imgRect.height);
    const sc = drag.startCrop;
    const minFrac = 0.08;

    if (drag.type === 'move') {
      const nextX = clamp(sc.x + dx, 0, 1 - sc.width);
      const nextY = clamp(sc.y + dy, 0, 1 - sc.height);
      setCrop({ ...sc, x: nextX, y: nextY });
      return;
    }

    const corner = drag.corner!;
    const right = sc.x + sc.width;
    const bottom = sc.y + sc.height;
    const imgAspect = rotatedDims.w / Math.max(1, rotatedDims.h);

    if (!lockAspect) {
      let x = sc.x;
      let y = sc.y;
      let w = sc.width;
      let h = sc.height;

      if (corner === 'se') {
        w = clamp(sc.width + dx, minFrac, 1 - sc.x);
        h = clamp(sc.height + dy, minFrac, 1 - sc.y);
      } else if (corner === 'sw') {
        const nx = clamp(sc.x + dx, 0, right - minFrac);
        x = nx;
        w = right - nx;
        h = clamp(sc.height + dy, minFrac, 1 - sc.y);
      } else if (corner === 'ne') {
        w = clamp(sc.width + dx, minFrac, 1 - sc.x);
        const ny = clamp(sc.y + dy, 0, bottom - minFrac);
        y = ny;
        h = bottom - ny;
      } else if (corner === 'nw') {
        const nx = clamp(sc.x + dx, 0, right - minFrac);
        const ny = clamp(sc.y + dy, 0, bottom - minFrac);
        x = nx;
        w = right - nx;
        y = ny;
        h = bottom - ny;
      }
      setCrop({ x, y, width: w, height: h });
      return;
    }

    // Aspect-locked opposite-corner resize: w / h = safeTargetAspect / imgAspect
    const normRatio = safeTargetAspect / imgAspect;
    let w = sc.width;
    let h = sc.height;
    let x = sc.x;
    let y = sc.y;

    if (corner === 'se') {
      const maxW = Math.min(1 - sc.x, (1 - sc.y) * normRatio);
      w = clamp(sc.width + dx, minFrac, maxW);
      h = w / normRatio;
    } else if (corner === 'sw') {
      const maxW = Math.min(right, (1 - sc.y) * normRatio);
      w = clamp(sc.width - dx, minFrac, maxW);
      h = w / normRatio;
      x = right - w;
    } else if (corner === 'ne') {
      const maxW = Math.min(1 - sc.x, bottom * normRatio);
      w = clamp(sc.width + dx, minFrac, maxW);
      h = w / normRatio;
      y = bottom - h;
    } else if (corner === 'nw') {
      const maxW = Math.min(right, bottom * normRatio);
      w = clamp(sc.width - dx, minFrac, maxW);
      h = w / normRatio;
      x = right - w;
      y = bottom - h;
    }

    setCrop({ x, y, width: w, height: h });
  };

  const onCropPointerUp = () => {
    dragRef.current = null;
  };

  const handleWheelZoom = (e: React.WheelEvent) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.12 : -0.12;
    setZoom((z) => clamp(Number((z + delta).toFixed(2)), 1, 4));
  };

  const rotateBy = (delta: 90 | -90) => {
    setRotationDeg((prev) => (((prev + delta) % 360) + 360) % 360 as 0 | 90 | 180 | 270);
  };

  // Compute displayed image box inside dark workspace
  const imgAspect = rotatedDims.w / Math.max(1, rotatedDims.h);
  const baseBoxStyle = useMemo(() => {
    const maxW = 540;
    const maxH = 440;
    let w = maxW;
    let h = w / imgAspect;
    if (h > maxH) {
      h = maxH;
      w = h * imgAspect;
    }
    return {
      width: Math.round(w * zoom),
      height: Math.round(h * zoom),
    };
  }, [imgAspect, zoom]);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50">
          <div className="flex items-center gap-3 min-w-0">
            <h2 className="text-sm font-bold text-slate-900 truncate">
              Image Editor — {fieldLabel || 'Photo / Stamp'}
            </h2>
            <div className="flex items-center bg-slate-200/80 p-0.5 rounded-lg">
              <button
                type="button"
                onClick={() => setActiveTab('passport')}
                className={`px-3 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  activeTab === 'passport'
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Crop className="w-3.5 h-3.5" />
                <span>Passport Photo Crop</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('signature')}
                className={`px-3 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  activeTab === 'signature'
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Stamp className="w-3.5 h-3.5" />
                <span>Signature / Stamp Auto-Clean</span>
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={onCancel}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200 transition-colors"
            title="Cancel (Esc)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        {activeTab === 'passport' ? (
          <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
            {/* Dark Crop Workspace (#0B0F17) */}
            <div
              ref={stageRef}
              onWheel={handleWheelZoom}
              className="flex-1 min-h-[340px] bg-[#0B0F17] overflow-auto flex items-center justify-center p-6 select-none relative"
            >
              {rotatedPreviewUrl ? (
                <div
                  ref={imgBoxRef}
                  style={{ width: baseBoxStyle.width, height: baseBoxStyle.height }}
                  className="relative shrink-0 shadow-2xl"
                >
                  <img
                    src={rotatedPreviewUrl}
                    alt="Crop source"
                    draggable={false}
                    style={{
                      filter: `brightness(${100 + brightness}%)`,
                    }}
                    className="w-full h-full object-fill pointer-events-none select-none block"
                  />

                  {/* Dark rgba(0,0,0,0.6) Scrim Outside Crop Box */}
                  <div
                    className="absolute left-0 top-0 right-0 bg-black/60 pointer-events-none"
                    style={{ height: `${crop.y * 100}%` }}
                  />
                  <div
                    className="absolute left-0 right-0 bottom-0 bg-black/60 pointer-events-none"
                    style={{ top: `${(crop.y + crop.height) * 100}%` }}
                  />
                  <div
                    className="absolute left-0 bg-black/60 pointer-events-none"
                    style={{
                      top: `${crop.y * 100}%`,
                      height: `${crop.height * 100}%`,
                      width: `${crop.x * 100}%`,
                    }}
                  />
                  <div
                    className="absolute right-0 bg-black/60 pointer-events-none"
                    style={{
                      top: `${crop.y * 100}%`,
                      height: `${crop.height * 100}%`,
                      left: `${(crop.x + crop.width) * 100}%`,
                    }}
                  />

                  {/* Interactive Crop Rectangle */}
                  <div
                    onPointerDown={(e) => onCropPointerDown(e, 'move')}
                    onPointerMove={onCropPointerMove}
                    onPointerUp={onCropPointerUp}
                    onPointerCancel={onCropPointerUp}
                    style={{
                      left: `${crop.x * 100}%`,
                      top: `${crop.y * 100}%`,
                      width: `${crop.width * 100}%`,
                      height: `${crop.height * 100}%`,
                    }}
                    className="absolute border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.5)] cursor-move touch-none"
                  >
                    {/* Rule of Thirds Grid */}
                    <div className="absolute inset-0 pointer-events-none">
                      <div className="absolute top-1/3 left-0 right-0 h-px bg-white/35" />
                      <div className="absolute top-2/3 left-0 right-0 h-px bg-white/35" />
                      <div className="absolute left-1/3 top-0 bottom-0 w-px bg-white/35" />
                      <div className="absolute left-2/3 top-0 bottom-0 w-px bg-white/35" />
                    </div>

                    {/* Toggleable SVG Head/Shoulder Guide */}
                    {showGuide && (
                      <svg
                        viewBox="0 0 100 125"
                        preserveAspectRatio="none"
                        className="absolute inset-0 w-full h-full pointer-events-none opacity-65"
                      >
                        <ellipse
                          cx="50"
                          cy="42"
                          rx="22"
                          ry="27"
                          fill="none"
                          stroke="#38BDF8"
                          strokeWidth="1.4"
                          strokeDasharray="3 2.5"
                        />
                        <path
                          d="M 10 123 C 14 92, 30 82, 50 82 C 70 82, 86 92, 90 123"
                          fill="none"
                          stroke="#38BDF8"
                          strokeWidth="1.4"
                          strokeDasharray="3 2.5"
                        />
                      </svg>
                    )}

                    {/* 4 Corner Resize Handles */}
                    {(
                      [
                        { key: 'nw', cls: '-top-2 -left-2 cursor-nwse-resize' },
                        { key: 'ne', cls: '-top-2 -right-2 cursor-nesw-resize' },
                        { key: 'sw', cls: '-bottom-2 -left-2 cursor-nesw-resize' },
                        { key: 'se', cls: '-bottom-2 -right-2 cursor-nwse-resize' },
                      ] as { key: CornerHandle; cls: string }[]
                    ).map((c) => (
                      <div
                        key={c.key}
                        onPointerDown={(e) => onCropPointerDown(e, 'resize', c.key)}
                        onPointerMove={onCropPointerMove}
                        onPointerUp={onCropPointerUp}
                        onPointerCancel={onCropPointerUp}
                        className={`absolute w-4 h-4 bg-white border-2 border-blue-600 rounded-xs shadow touch-none ${c.cls}`}
                      />
                    ))}
                  </div>
                </div>
              ) : (
                <span className="text-xs text-slate-400">Loading image...</span>
              )}
            </div>

            {/* Right Controls + Live Passport Preview */}
            <div className="w-full md:w-80 shrink-0 bg-white border-t md:border-t-0 md:border-l border-slate-200 p-4 overflow-y-auto space-y-4">
              {/* Live Passport Preview */}
              <div className="flex items-center gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div
                  className="bg-white border border-slate-300 shadow-xs overflow-hidden shrink-0 flex items-center justify-center"
                  style={{
                    width: 68,
                    height: Math.round(68 / safeTargetAspect),
                    maxHeight: 96,
                  }}
                >
                  {passportLivePreviewUrl ? (
                    <img
                      src={passportLivePreviewUrl}
                      alt="Passport preview"
                      className={`w-full h-full ${lockAspect ? 'object-cover' : 'object-contain'}`}
                    />
                  ) : null}
                </div>
                <div className="text-xs space-y-0.5">
                  <div className="font-bold text-slate-800">Live Passport Preview</div>
                  <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                    Box Ratio {safeTargetAspect.toFixed(2)}:1
                  </div>
                  <div className="text-[10px] text-slate-500">
                    {lockAspect ? 'Exact PDF box fit (Cover)' : 'Free crop (Contain)'}
                  </div>
                </div>
              </div>

              {/* Rotate + Mode */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => rotateBy(-90)}
                  className="py-1.5 px-2.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center justify-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Rotate Left</span>
                </button>
                <button
                  type="button"
                  onClick={() => rotateBy(90)}
                  className="py-1.5 px-2.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center justify-center gap-1.5"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>Rotate Right</span>
                </button>
              </div>

              {/* Lock to Box vs Free Crop */}
              <div className="space-y-1">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Crop Aspect Mode
                </span>
                <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => handleToggleLockAspect(true)}
                    className={`py-1.5 px-2 rounded text-xs font-semibold flex items-center justify-center gap-1 transition-colors ${
                      lockAspect ? 'bg-blue-700 text-white' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Lock className="w-3 h-3" />
                    <span>Lock to Box</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleLockAspect(false)}
                    className={`py-1.5 px-2 rounded text-xs font-semibold flex items-center justify-center gap-1 transition-colors ${
                      !lockAspect ? 'bg-blue-700 text-white' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Unlock className="w-3 h-3" />
                    <span>Free Crop</span>
                  </button>
                </div>
              </div>

              {/* Zoom Slider */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700 flex items-center gap-1">
                    <ZoomIn className="w-3.5 h-3.5 text-slate-500" />
                    Zoom
                  </span>
                  <span className="font-mono tabular-nums text-slate-600">
                    {zoom.toFixed(2)}×
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={4}
                  step={0.05}
                  value={zoom}
                  onChange={(e) => setZoom(parseFloat(e.target.value))}
                  className="w-full accent-blue-700"
                />
              </div>

              {/* Brightness Slider + 1-click Brighten */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700 flex items-center gap-1">
                    <Sun className="w-3.5 h-3.5 text-slate-500" />
                    Brightness
                  </span>
                  <span className="font-mono tabular-nums text-slate-600">
                    {brightness > 0 ? `+${brightness}%` : `${brightness}%`}
                  </span>
                </div>
                <input
                  type="range"
                  min={-30}
                  max={50}
                  step={1}
                  value={brightness}
                  onChange={(e) => setBrightness(parseInt(e.target.value, 10))}
                  className="w-full accent-blue-700"
                />
                <button
                  type="button"
                  onClick={() => setBrightness((b) => Math.min(50, b < 15 ? 16 : b + 8))}
                  className="w-full py-1.5 px-2.5 rounded-md border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>1-Click Brighten Photo</span>
                </button>
              </div>

              {/* Head Guide + Reset */}
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowGuide((g) => !g)}
                  className={`flex-1 py-1.5 px-2 rounded-md border text-xs font-semibold flex items-center justify-center gap-1 transition-colors ${
                    showGuide
                      ? 'border-blue-300 bg-blue-50 text-blue-800'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <User className="w-3.5 h-3.5" />
                  <span>Face Guide</span>
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="py-1.5 px-3 rounded-md border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 flex items-center gap-1"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* SIGNATURE / STAMP AUTO-CLEAN TAB */
          <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
            <div
              className="flex-1 min-h-[340px] flex items-center justify-center p-8 overflow-auto"
              style={{
                backgroundImage:
                  'linear-gradient(45deg, #e2e8f0 25%, transparent 25%), linear-gradient(-45deg, #e2e8f0 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e2e8f0 75%), linear-gradient(-45deg, transparent 75%, #e2e8f0 75%)',
                backgroundSize: '20px 20px',
                backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
                backgroundColor: '#f8fafc',
              }}
            >
              {cleanedPreviewUrl ? (
                <img
                  src={cleanedPreviewUrl}
                  alt="Cleaned signature or stamp"
                  className="max-w-full max-h-[380px] object-contain drop-shadow-xs"
                />
              ) : (
                <span className="text-xs text-slate-500">Cleaning paper background...</span>
              )}
            </div>

            <div className="w-full md:w-80 shrink-0 bg-white border-t md:border-t-0 md:border-l border-slate-200 p-4 overflow-y-auto space-y-4">
              <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-xs text-blue-900 leading-relaxed">
                <strong>Chroma Ink Protection Active:</strong> Removes white & light paper
                background while keeping blue, red, purple, and black stamp/signature inks crisp.
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => rotateBy(-90)}
                  className="py-1.5 px-2.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center justify-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Rotate Left</span>
                </button>
                <button
                  type="button"
                  onClick={() => rotateBy(90)}
                  className="py-1.5 px-2.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center justify-center gap-1.5"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>Rotate Right</span>
                </button>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700">Paper Removal Cutoff</span>
                  <span className="font-mono tabular-nums text-slate-600">{sigThreshold}</span>
                </div>
                <input
                  type="range"
                  min={130}
                  max={242}
                  step={1}
                  value={sigThreshold}
                  onChange={(e) => setSigThreshold(parseInt(e.target.value, 10))}
                  className="w-full accent-blue-700"
                />
                <p className="text-[10px] text-slate-500">
                  Lower removes darker shadows/paper; higher preserves very faint pen strokes.
                </p>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700">Edge Feathering</span>
                  <span className="font-mono tabular-nums text-slate-600">{sigFeather}</span>
                </div>
                <input
                  type="range"
                  min={8}
                  max={65}
                  step={1}
                  value={sigFeather}
                  onChange={(e) => setSigFeather(parseInt(e.target.value, 10))}
                  className="w-full accent-blue-700"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700">Ink Richness</span>
                  <span className="font-mono tabular-nums text-slate-600">+{sigInkBoost}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={40}
                  step={2}
                  value={sigInkBoost}
                  onChange={(e) => setSigInkBoost(parseInt(e.target.value, 10))}
                  className="w-full accent-blue-700"
                />
              </div>

              <label className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-slate-200 bg-slate-50 cursor-pointer">
                <div>
                  <div className="text-xs font-semibold text-slate-800">Auto-Trim Margins</div>
                  <div className="text-[10px] text-slate-500">
                    Crops empty transparent space around ink
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={sigAutoTrim}
                  onChange={(e) => setSigAutoTrim(e.target.checked)}
                  className="w-4 h-4 accent-blue-700 rounded"
                />
              </label>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
          <span className="text-[11px] text-slate-500 hidden sm:inline">
            Press <kbd className="px-1.5 py-0.5 bg-white border border-slate-300 rounded font-mono text-[10px]">Enter</kbd> to apply or{' '}
            <kbd className="px-1.5 py-0.5 bg-white border border-slate-300 rounded font-mono text-[10px]">Esc</kbd> to cancel
          </span>
          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleApply}
              className="px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-xs"
            >
              <Check className="w-3.5 h-3.5" />
              <span>
                {activeTab === 'passport' ? 'Apply Cropped Photo' : 'Apply Cleaned PNG'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
