import type { PhotoBoxCandidate } from '../types';
import { destroyPdfHandle, loadPdfDocument } from './pdfWorker';

interface Segment {
  coord: number; // y for horizontal, x for vertical
  start: number;
  end: number;
  length: number;
}

function isBorderPixel(r: number, g: number, b: number): boolean {
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  // Dark gray / black printed border
  if (lum < 158) return true;
  // Blue printed government form border
  if (b - r > 26 && b - g > 12 && lum < 215) return true;
  return false;
}

function isLightInteriorPixel(r: number, g: number, b: number): boolean {
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  return lum > 212;
}

function clusterLines(segments: Segment[], mergeTol = 4): Segment[] {
  if (segments.length === 0) return [];
  const sorted = [...segments].sort((a, b) => a.coord - b.coord || a.start - b.start);
  const merged: Segment[] = [];

  for (const seg of sorted) {
    const existing = merged.find(
      (m) =>
        Math.abs(m.coord - seg.coord) <= mergeTol &&
        Math.min(m.end, seg.end) - Math.max(m.start, seg.start) >= -6
    );
    if (existing) {
      existing.start = Math.min(existing.start, seg.start);
      existing.end = Math.max(existing.end, seg.end);
      existing.length = existing.end - existing.start;
      existing.coord = Math.round((existing.coord + seg.coord) / 2);
    } else {
      merged.push({ ...seg });
    }
  }
  return merged;
}

/**
 * Renders Page 1 at ~1000px width, scans the top 55% for a closed rectangular
 * passport photo box (dark or blue border, aspect 0.60-1.15, >=70% white interior),
 * prioritizes top-right placement, and insets by 2.5px.
 */
export async function detectPassportPhotoBox(
  pdfBytes: ArrayBuffer | Uint8Array
): Promise<PhotoBoxCandidate | null> {
  let handle: Awaited<ReturnType<typeof loadPdfDocument>> | null = null;
  try {
    handle = await loadPdfDocument(pdfBytes);
    const page = await handle.pdfDoc.getPage(1);
    const baseViewport = page.getViewport({ scale: 1 });
    const targetWidth = 1000;
    const scale = targetWidth / Math.max(1, baseViewport.width);
    const viewport = page.getViewport({ scale });

    const width = Math.round(viewport.width);
    const height = Math.round(viewport.height);

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);

    await page.render({
      canvasContext: ctx,
      viewport,
      canvas,
    } as any).promise;

    const scanHeight = Math.min(height, Math.round(height * 0.55));
    const imageData = ctx.getImageData(0, 0, width, scanHeight);
    const data = imageData.data;

    // Build binary edge mask for fast scanning
    const edgeMask = new Uint8Array(width * scanHeight);
    for (let y = 0; y < scanHeight; y++) {
      const rowOffset = y * width;
      for (let x = 0; x < width; x++) {
        const idx = (rowOffset + x) * 4;
        if (isBorderPixel(data[idx], data[idx + 1], data[idx + 2])) {
          edgeMask[rowOffset + x] = 1;
        }
      }
    }

    const minBoxW = Math.round(width * 0.075);
    const maxBoxW = Math.round(width * 0.28);
    const minBoxH = Math.round(height * 0.065);
    const maxBoxH = Math.round(height * 0.28);

    // 1. Detect horizontal line runs (allowing 2px small gaps)
    const rawH: Segment[] = [];
    for (let y = 8; y < scanHeight - 8; y++) {
      const rowOffset = y * width;
      let runStart = -1;
      let gap = 0;
      for (let x = 8; x < width - 8; x++) {
        if (edgeMask[rowOffset + x]) {
          if (runStart === -1) runStart = x;
          gap = 0;
        } else if (runStart !== -1) {
          gap++;
          if (gap > 3) {
            const runEnd = x - gap;
            const len = runEnd - runStart;
            if (len >= minBoxW * 0.8 && len <= maxBoxW * 1.15) {
              rawH.push({ coord: y, start: runStart, end: runEnd, length: len });
            }
            runStart = -1;
            gap = 0;
          }
        }
      }
      if (runStart !== -1) {
        const runEnd = width - 8 - gap;
        const len = runEnd - runStart;
        if (len >= minBoxW * 0.8 && len <= maxBoxW * 1.15) {
          rawH.push({ coord: y, start: runStart, end: runEnd, length: len });
        }
      }
    }

    // 2. Detect vertical line runs
    const rawV: Segment[] = [];
    for (let x = 8; x < width - 8; x++) {
      let runStart = -1;
      let gap = 0;
      for (let y = 8; y < scanHeight - 8; y++) {
        if (edgeMask[y * width + x]) {
          if (runStart === -1) runStart = y;
          gap = 0;
        } else if (runStart !== -1) {
          gap++;
          if (gap > 3) {
            const runEnd = y - gap;
            const len = runEnd - runStart;
            if (len >= minBoxH * 0.8 && len <= maxBoxH * 1.15) {
              rawV.push({ coord: x, start: runStart, end: runEnd, length: len });
            }
            runStart = -1;
            gap = 0;
          }
        }
      }
      if (runStart !== -1) {
        const runEnd = scanHeight - 8 - gap;
        const len = runEnd - runStart;
        if (len >= minBoxH * 0.8 && len <= maxBoxH * 1.15) {
          rawV.push({ coord: x, start: runStart, end: runEnd, length: len });
        }
      }
    }

    const hLines = clusterLines(rawH, 4);
    const vLines = clusterLines(rawV, 4);

    // Helper: check border continuity within a +/-2px band
    const hCoverage = (y: number, x1: number, x2: number): number => {
      let hits = 0;
      const total = Math.max(1, x2 - x1);
      for (let x = x1; x <= x2; x++) {
        let found = false;
        for (let dy = -2; dy <= 2; dy++) {
          const yy = y + dy;
          if (yy >= 0 && yy < scanHeight && edgeMask[yy * width + x]) {
            found = true;
            break;
          }
        }
        if (found) hits++;
      }
      return hits / total;
    };

    const vCoverage = (x: number, y1: number, y2: number): number => {
      let hits = 0;
      const total = Math.max(1, y2 - y1);
      for (let y = y1; y <= y2; y++) {
        let found = false;
        for (let dx = -2; dx <= 2; dx++) {
          const xx = x + dx;
          if (xx >= 0 && xx < width && edgeMask[y * width + xx]) {
            found = true;
            break;
          }
        }
        if (found) hits++;
      }
      return hits / total;
    };

    const interiorWhiteRatio = (x1: number, y1: number, x2: number, y2: number): number => {
      const pad = 6;
      const ix1 = Math.min(x2 - 1, x1 + pad);
      const iy1 = Math.min(y2 - 1, y1 + pad);
      const ix2 = Math.max(ix1 + 1, x2 - pad);
      const iy2 = Math.max(iy1 + 1, y2 - pad);
      let white = 0;
      let total = 0;
      for (let y = iy1; y <= iy2; y += 2) {
        const rowOffset = y * width;
        for (let x = ix1; x <= ix2; x += 2) {
          const idx = (rowOffset + x) * 4;
          if (isLightInteriorPixel(data[idx], data[idx + 1], data[idx + 2])) {
            white++;
          }
          total++;
        }
      }
      return total > 0 ? white / total : 0;
    };

    let best: PhotoBoxCandidate | null = null;
    const cornerTol = 12;

    for (let i = 0; i < hLines.length; i++) {
      const top = hLines[i];
      for (let j = i + 1; j < hLines.length; j++) {
        const bottom = hLines[j];
        const boxH = bottom.coord - top.coord;
        if (boxH < minBoxH || boxH > maxBoxH) continue;

        const overlapStart = Math.max(top.start, bottom.start);
        const overlapEnd = Math.min(top.end, bottom.end);
        const overlapW = overlapEnd - overlapStart;
        if (overlapW < minBoxW || overlapW > maxBoxW) continue;

        // Find matching left and right vertical lines
        const leftCandidates = vLines.filter(
          (v) =>
            Math.abs(v.coord - overlapStart) <= cornerTol &&
            v.start <= top.coord + cornerTol &&
            v.end >= bottom.coord - cornerTol
        );
        if (leftCandidates.length === 0) continue;

        const rightCandidates = vLines.filter(
          (v) =>
            Math.abs(v.coord - overlapEnd) <= cornerTol &&
            v.start <= top.coord + cornerTol &&
            v.end >= bottom.coord - cornerTol
        );
        if (rightCandidates.length === 0) continue;

        const leftX = leftCandidates[0].coord;
        const rightX = rightCandidates[rightCandidates.length - 1].coord;
        const boxW = rightX - leftX;
        if (boxW < minBoxW || boxW > maxBoxW) continue;

        const aspect = boxW / boxH;
        if (aspect < 0.6 || aspect > 1.15) continue;

        const covTop = hCoverage(top.coord, leftX, rightX);
        const covBottom = hCoverage(bottom.coord, leftX, rightX);
        const covLeft = vCoverage(leftX, top.coord, bottom.coord);
        const covRight = vCoverage(rightX, top.coord, bottom.coord);
        const minBorderCov = Math.min(covTop, covBottom, covLeft, covRight);
        if (minBorderCov < 0.65) continue;

        const whiteRatio = interiorWhiteRatio(leftX, top.coord, rightX, bottom.coord);
        if (whiteRatio < 0.7) continue;

        // Score candidate: prioritize top-right, passport ratio (~0.78), border strength, whiteness
        const xNorm = (leftX + rightX) / (2 * width);
        const yNorm = (top.coord + bottom.coord) / (2 * height);
        const topRightBonus = xNorm > 0.58 ? 35 : xNorm > 0.4 ? 12 : 0;
        const upperBonus = yNorm < 0.35 ? 18 : 6;
        const aspectScore = Math.max(0, 22 - Math.abs(aspect - 0.78) * 45);
        const borderScore = ((covTop + covBottom + covLeft + covRight) / 4) * 25;
        const whiteScore = whiteRatio * 15;
        const score = topRightBonus + upperBonus + aspectScore + borderScore + whiteScore;

        // Inset by 2.5px on all sides so image sits cleanly inside printed border
        const inset = 2.5;
        const finalX = Math.max(0, leftX + inset);
        const finalY = Math.max(0, top.coord + inset);
        const finalW = Math.max(10, boxW - inset * 2);
        const finalH = Math.max(10, boxH - inset * 2);

        if (!best || score > best.score) {
          best = {
            x: Number(((finalX / width) * 100).toFixed(2)),
            y: Number(((finalY / height) * 100).toFixed(2)),
            width: Number(((finalW / width) * 100).toFixed(2)),
            height: Number(((finalH / height) * 100).toFixed(2)),
            score,
          };
        }
      }
    }

    canvas.width = 0;
    canvas.height = 0;
    return best;
  } catch {
    return null;
  } finally {
    destroyPdfHandle(handle);
  }
}
