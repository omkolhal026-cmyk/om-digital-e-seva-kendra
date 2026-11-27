export interface NormalizedCropRect {
  /** Normalized 0..1 relative to rotated image dimensions */
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PassportCropExportOptions {
  sourceImage: HTMLImageElement;
  rotationDeg: 0 | 90 | 180 | 270;
  crop: NormalizedCropRect;
  /** -30 to +50 percentage */
  brightness: number;
  /** Optional subtle contrast adjustment (-20..+30) */
  contrast?: number;
}

export function loadImageFromDataUrl(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load image'));
    img.src = dataUrl;
  });
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });
}

function createRotatedSourceCanvas(
  sourceImage: HTMLImageElement,
  rotationDeg: 0 | 90 | 180 | 270
): HTMLCanvasElement {
  const natW = sourceImage.naturalWidth || sourceImage.width;
  const natH = sourceImage.naturalHeight || sourceImage.height;
  const swap = rotationDeg === 90 || rotationDeg === 270;
  const rotW = swap ? natH : natW;
  const rotH = swap ? natW : natH;

  const canvas = document.createElement('canvas');
  canvas.width = rotW;
  canvas.height = rotH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.save();
  ctx.translate(rotW / 2, rotH / 2);
  ctx.rotate((rotationDeg * Math.PI) / 180);
  ctx.drawImage(sourceImage, -natW / 2, -natH / 2, natW, natH);
  ctx.restore();
  return canvas;
}

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

/**
 * Exports a cropped, rotated, brightness-adjusted passport photo directly from the
 * full-resolution source image (targeting at least 600px on the longer side if source permits).
 */
export function exportCroppedPassportPhoto(options: PassportCropExportOptions): string {
  const { sourceImage, rotationDeg, crop, brightness, contrast = 0 } = options;

  const rotatedCanvas = createRotatedSourceCanvas(sourceImage, rotationDeg);
  const rotW = rotatedCanvas.width;
  const rotH = rotatedCanvas.height;

  const sx = Math.max(0, Math.round(crop.x * rotW));
  const sy = Math.max(0, Math.round(crop.y * rotH));
  const sw = Math.max(1, Math.min(rotW - sx, Math.round(crop.width * rotW)));
  const sh = Math.max(1, Math.min(rotH - sy, Math.round(crop.height * rotH)));

  const longerSrc = Math.max(sw, sh);
  let scale = 1;
  if (longerSrc > 1800) {
    scale = 1800 / longerSrc;
  } else if (longerSrc < 600) {
    // Allow modest upscale up to 1.6x only if source is small, capped at 600px
    scale = Math.min(1.6, 600 / longerSrc);
  }

  const outW = Math.max(1, Math.round(sw * scale));
  const outH = Math.max(1, Math.round(sh * scale));

  const outCanvas = document.createElement('canvas');
  outCanvas.width = outW;
  outCanvas.height = outH;
  const ctx = outCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return '';

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, outW, outH);
  ctx.drawImage(rotatedCanvas, sx, sy, sw, sh, 0, 0, outW, outH);

  if (brightness !== 0 || contrast !== 0) {
    const imgData = ctx.getImageData(0, 0, outW, outH);
    const d = imgData.data;
    const bFactor = 1 + brightness / 100;
    const bOffset = brightness > 0 ? brightness * 0.45 : brightness * 0.35;
    const cFactor = 1 + contrast / 100;

    for (let i = 0; i < d.length; i += 4) {
      let r = d[i] * bFactor + bOffset;
      let g = d[i + 1] * bFactor + bOffset;
      let b = d[i + 2] * bFactor + bOffset;

      if (contrast !== 0) {
        r = (r - 128) * cFactor + 128;
        g = (g - 128) * cFactor + 128;
        b = (b - 128) * cFactor + 128;
      }

      d[i] = clampByte(r);
      d[i + 1] = clampByte(g);
      d[i + 2] = clampByte(b);
    }
    ctx.putImageData(imgData, 0, 0);
  }

  const dataUrl = outCanvas.toDataURL('image/jpeg', 0.94);
  rotatedCanvas.width = 0;
  rotatedCanvas.height = 0;
  outCanvas.width = 0;
  outCanvas.height = 0;
  return dataUrl;
}

export interface SignatureCleanOptions {
  /** Threshold 120..245 (default 202): higher removes more off-white paper */
  threshold?: number;
  /** Feather width in luminance units (default 34) */
  feather?: number;
  /** Rotation in 90-degree increments */
  rotationDeg?: 0 | 90 | 180 | 270;
  /** Ink boost factor 0..40 (default 18) */
  inkBoost?: number;
  /** Auto-trim transparent margins (default true) */
  autoTrim?: boolean;
}

/**
 * Removes white/off-white paper background from signatures and rubber stamps
 * using chroma ink protection (`lum - chroma * 0.38`) + smooth feathering,
 * then auto-trims transparent margins to a clean transparent PNG.
 */
export function cleanSignatureOrStamp(
  sourceImage: HTMLImageElement,
  options: SignatureCleanOptions = {}
): string {
  const {
    threshold = 202,
    feather = 34,
    rotationDeg = 0,
    inkBoost = 18,
    autoTrim = true,
  } = options;

  const rotatedCanvas = createRotatedSourceCanvas(sourceImage, rotationDeg);
  const srcW = rotatedCanvas.width;
  const srcH = rotatedCanvas.height;

  // Cap processing size for speed while keeping crisp stamp detail
  const maxDim = 1600;
  const scale = Math.max(srcW, srcH) > maxDim ? maxDim / Math.max(srcW, srcH) : 1;
  const w = Math.max(1, Math.round(srcW * scale));
  const h = Math.max(1, Math.round(srcH * scale));

  const workCanvas = document.createElement('canvas');
  workCanvas.width = w;
  workCanvas.height = h;
  const ctx = workCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return '';

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(rotatedCanvas, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  const low = Math.max(0, threshold - feather);
  const high = Math.min(255, threshold);
  const span = Math.max(1, high - low);
  const boostMult = 1 + inkBoost / 100;

  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < h; y++) {
    const rowOff = y * w;
    for (let x = 0; x < w; x++) {
      const i = (rowOff + x) * 4;
      const origA = d[i + 3];
      if (origA < 8) {
        d[i + 3] = 0;
        continue;
      }

      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];

      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const chroma = Math.max(r, g, b) - Math.min(r, g, b);
      // Chroma ink protection preserves colored stamp ink (blue/red/violet/green)
      const effLum = lum - chroma * 0.38;

      let alphaFactor = 1;
      if (effLum >= high) {
        alphaFactor = 0;
      } else if (effLum > low) {
        const t = (high - effLum) / span; // 0..1
        // Smoothstep feathering
        alphaFactor = t * t * (3 - 2 * t);
      }

      const newA = Math.round(origA * alphaFactor);
      d[i + 3] = newA;

      if (newA > 14) {
        // Gently darken/enrich ink pixels so stamp/signature prints crisply
        if (inkBoost > 0) {
          const avg = (r + g + b) / 3;
          d[i] = clampByte(r - (255 - r) * 0.08 + (r - avg) * (boostMult - 1) * 0.5);
          d[i + 1] = clampByte(g - (255 - g) * 0.08 + (g - avg) * (boostMult - 1) * 0.5);
          d[i + 2] = clampByte(b - (255 - b) * 0.08 + (b - avg) * (boostMult - 1) * 0.5);
        }
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);

  let finalDataUrl: string;
  if (autoTrim && maxX > minX && maxY > minY) {
    const pad = 4;
    const tx = Math.max(0, minX - pad);
    const ty = Math.max(0, minY - pad);
    const tw = Math.min(w - tx, maxX - minX + 1 + pad * 2);
    const th = Math.min(h - ty, maxY - minY + 1 + pad * 2);

    const trimCanvas = document.createElement('canvas');
    trimCanvas.width = Math.max(1, tw);
    trimCanvas.height = Math.max(1, th);
    const tCtx = trimCanvas.getContext('2d');
    if (tCtx) {
      tCtx.drawImage(workCanvas, tx, ty, tw, th, 0, 0, tw, th);
      finalDataUrl = trimCanvas.toDataURL('image/png');
    } else {
      finalDataUrl = workCanvas.toDataURL('image/png');
    }
    trimCanvas.width = 0;
    trimCanvas.height = 0;
  } else {
    finalDataUrl = workCanvas.toDataURL('image/png');
  }

  rotatedCanvas.width = 0;
  rotatedCanvas.height = 0;
  workCanvas.width = 0;
  workCanvas.height = 0;
  return finalDataUrl;
}
