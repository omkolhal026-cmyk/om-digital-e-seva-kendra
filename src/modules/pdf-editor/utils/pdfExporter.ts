import { PDFDocument, degrees } from 'pdf-lib';
import type { PdfField } from '../types';
import { loadImageFromDataUrl } from './imageProcessor';

const MAX_CANVAS_DIM = 8192;
const TARGET_EXPORT_SCALE = 4;

async function ensureDevanagariFontsLoaded(): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) return;
  try {
    await document.fonts.ready;
    await Promise.allSettled([
      document.fonts.load('400 16px "Noto Sans Devanagari"'),
      document.fonts.load('700 16px "Noto Sans Devanagari"'),
      document.fonts.load('400 16px "Noto Serif Devanagari"'),
      document.fonts.load('700 16px "Noto Serif Devanagari"'),
    ]);
  } catch {
    // Proceed gracefully if offline or font load rejects
  }
}

function segmentGraphemes(text: string): string[] {
  try {
    const SegmenterCtor = (Intl as any)?.Segmenter;
    if (typeof SegmenterCtor === 'function') {
      const segmenter = new SegmenterCtor('mr', { granularity: 'grapheme' });
      const result: string[] = [];
      for (const item of segmenter.segment(text)) {
        result.push(item.segment);
      }
      return result;
    }
  } catch {
    // Fallback below
  }
  return Array.from(text);
}

/**
 * Wraps Marathi (Devanagari) and English text cleanly without breaking grapheme clusters/matras.
 */
function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const safeMax = Math.max(8, maxWidth);
  const paragraphs = text.replace(/\r\n/g, '\n').split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    if (para.length === 0) {
      lines.push('');
      continue;
    }

    const words = para.split(/(\s+)/);
    let currentLine = '';

    for (const token of words) {
      if (!token) continue;
      const testLine = currentLine + token;
      if (ctx.measureText(testLine).width <= safeMax) {
        currentLine = testLine;
        continue;
      }

      if (currentLine.trim().length > 0) {
        lines.push(currentLine.trimEnd());
        currentLine = token.trimStart();
      } else {
        currentLine = token;
      }

      // If single token exceeds maxWidth, wrap by Marathi grapheme clusters
      if (ctx.measureText(currentLine).width > safeMax) {
        const graphemes = segmentGraphemes(currentLine);
        let chunk = '';
        for (const g of graphemes) {
          if (chunk.length > 0 && ctx.measureText(chunk + g).width > safeMax) {
            lines.push(chunk);
            chunk = g;
          } else {
            chunk += g;
          }
        }
        currentLine = chunk;
      }
    }

    if (currentLine.length > 0 || para.length === 0) {
      lines.push(currentLine.trimEnd());
    }
  }

  return lines;
}

function drawImageFitted(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  fit: 'cover' | 'contain'
): void {
  const natW = img.naturalWidth || img.width || 1;
  const natH = img.naturalHeight || img.height || 1;

  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  if (fit === 'cover') {
    const scale = Math.max(w / natW, h / natH);
    const drawW = natW * scale;
    const drawH = natH * scale;
    const dx = x + (w - drawW) / 2;
    const dy = y + (h - drawH) / 2;
    ctx.drawImage(img, dx, dy, drawW, drawH);
  } else {
    const scale = Math.min(w / natW, h / natH);
    const drawW = natW * scale;
    const drawH = natH * scale;
    const dx = x + (w - drawW) / 2;
    const dy = y + (h - drawH) / 2;
    ctx.drawImage(img, dx, dy, drawW, drawH);
  }

  ctx.restore();
}

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1] || '';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function normalizeRotation(angle: number): 0 | 90 | 180 | 270 {
  const mod = ((Math.round(angle / 90) * 90) % 360 + 360) % 360;
  if (mod === 90 || mod === 180 || mod === 270) return mod;
  return 0;
}

/**
 * Renders all overlays per page onto a 4x high-DPI transparent Canvas (capped at 8192px)
 * with Marathi grapheme-safe wrapping and embeds them into the original PDF via pdf-lib,
 * respecting CropBox/MediaBox and page rotation (0/90/180/270).
 */
export async function exportFilledPdf(
  blankPdfBytes: ArrayBuffer | Uint8Array,
  fields: PdfField[]
): Promise<Uint8Array> {
  await ensureDevanagariFontsLoaded();

  const source =
    blankPdfBytes instanceof Uint8Array ? blankPdfBytes : new Uint8Array(blankPdfBytes);
  const cloned = new Uint8Array(source.byteLength);
  cloned.set(source);

  const pdfDoc = await PDFDocument.load(cloned, {
    ignoreEncryption: true,
  });

  const pages = pdfDoc.getPages();

  // Preload all unique image data URLs once
  const imageCache = new Map<string, HTMLImageElement>();
  const imageFields = fields.filter((f) => f.type === 'image' && f.imageDataUrl);
  await Promise.all(
    imageFields.map(async (f) => {
      const url = f.imageDataUrl!;
      if (imageCache.has(url)) return;
      try {
        const img = await loadImageFromDataUrl(url);
        imageCache.set(url, img);
      } catch {
        // Skip broken image gracefully
      }
    })
  );

  for (let pageIdx = 0; pageIdx < pages.length; pageIdx++) {
    const pageNumber = pageIdx + 1;
    const pageFields = fields.filter((f) => f.pageNumber === pageNumber);
    if (pageFields.length === 0) continue;

    const page = pages[pageIdx];
    const box = page.getCropBox() || page.getMediaBox();
    const rot = normalizeRotation(page.getRotation().angle);

    const visualW = rot === 90 || rot === 270 ? box.height : box.width;
    const visualH = rot === 90 || rot === 270 ? box.width : box.height;

    const maxAllowedScale = MAX_CANVAS_DIM / Math.max(visualW, visualH, 1);
    const scale = Math.min(TARGET_EXPORT_SCALE, maxAllowedScale);

    const canvasW = Math.max(1, Math.round(visualW * scale));
    const canvasH = Math.max(1, Math.round(visualH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = canvasW;
    canvas.height = canvasH;
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;

    ctx.clearRect(0, 0, canvasW, canvasH);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    // Strict draw order: 1. whiteout -> 2. image -> 3. text
    const whiteouts = pageFields.filter((f) => f.type === 'whiteout');
    const images = pageFields.filter((f) => f.type === 'image');
    const texts = pageFields.filter((f) => f.type === 'text');

    for (const f of whiteouts) {
      const x = (f.x / 100) * canvasW;
      const y = (f.y / 100) * canvasH;
      const w = (f.width / 100) * canvasW;
      const h = (f.height / 100) * canvasH;
      ctx.fillStyle = f.whiteoutColor || '#FFFFFF';
      ctx.fillRect(x, y, w, h);
    }

    for (const f of images) {
      if (!f.imageDataUrl) continue;
      const img = imageCache.get(f.imageDataUrl);
      if (!img) continue;
      const x = (f.x / 100) * canvasW;
      const y = (f.y / 100) * canvasH;
      const w = (f.width / 100) * canvasW;
      const h = (f.height / 100) * canvasH;
      drawImageFitted(ctx, img, x, y, w, h, f.imageFit || 'cover');
    }

    for (const f of texts) {
      const content = f.text || '';
      const x = (f.x / 100) * canvasW;
      const y = (f.y / 100) * canvasH;
      const w = (f.width / 100) * canvasW;
      const h = (f.height / 100) * canvasH;

      if (f.whiteBg) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(x, y, w, h);
      }

      if (!content.trim()) continue;

      const fontSizePx = (f.fontSize || 12) * scale;
      const fontFamily = f.fontFamily || 'Noto Sans Devanagari';
      const weight = f.bold ? '700' : '400';
      const padX = Math.max(2 * scale, 2);
      const padY = Math.max(1.5 * scale, 1.5);
      const lineHeight = fontSizePx * 1.32;

      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();

      ctx.font = `${weight} ${fontSizePx}px "${fontFamily}", "Noto Sans Devanagari", sans-serif`;
      ctx.fillStyle = f.color || '#000000';
      ctx.textBaseline = 'top';

      const align = f.align || 'left';
      ctx.textAlign = align;

      const lines = wrapTextLines(ctx, content, w - padX * 2);
      let drawX = x + padX;
      if (align === 'center') drawX = x + w / 2;
      else if (align === 'right') drawX = x + w - padX;

      let curY = y + padY;
      for (const line of lines) {
        if (curY > y + h) break;
        ctx.fillText(line, drawX, curY);
        curY += lineHeight;
      }

      ctx.restore();
    }

    const pngDataUrl = canvas.toDataURL('image/png');
    const pngBytes = dataUrlToUint8Array(pngDataUrl);
    const embeddedPng = await pdfDoc.embedPng(pngBytes);

    // Draw embedded transparent PNG honoring CropBox & page rotation
    if (rot === 0) {
      page.drawImage(embeddedPng, {
        x: box.x,
        y: box.y,
        width: box.width,
        height: box.height,
        rotate: degrees(0),
      });
    } else if (rot === 90) {
      page.drawImage(embeddedPng, {
        x: box.x + box.width,
        y: box.y,
        width: box.height,
        height: box.width,
        rotate: degrees(90),
      });
    } else if (rot === 180) {
      page.drawImage(embeddedPng, {
        x: box.x + box.width,
        y: box.y + box.height,
        width: box.width,
        height: box.height,
        rotate: degrees(180),
      });
    } else {
      // rot === 270
      page.drawImage(embeddedPng, {
        x: box.x,
        y: box.y + box.height,
        width: box.height,
        height: box.width,
        rotate: degrees(270),
      });
    }

    canvas.width = 0;
    canvas.height = 0;
  }

  return await pdfDoc.save();
}
