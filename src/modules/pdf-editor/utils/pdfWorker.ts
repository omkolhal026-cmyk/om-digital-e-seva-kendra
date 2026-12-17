import * as pdfjsLib from 'pdfjs-dist';
import type { PDFDocumentLoadingTask, PDFDocumentProxy } from 'pdfjs-dist/types/src/display/api';

let workerConfigured = false;

export function ensurePdfWorker(): void {
  if (workerConfigured) return;
  workerConfigured = true;
  try {
    pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
      'pdfjs-dist/build/pdf.worker.min.mjs',
      import.meta.url
    ).toString();
  } catch {
    const version = pdfjsLib.version || '6.5.438';
    pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${version}/build/pdf.worker.min.mjs`;
  }
}

export interface LoadedPdfHandle {
  loadingTask: PDFDocumentLoadingTask;
  pdfDoc: PDFDocumentProxy;
}

/**
 * Always clones the source binary buffer before passing to pdfjs-dist so worker
 * transfer never detaches the caller's buffer.
 */
export async function loadPdfDocument(
  pdfBytes: ArrayBuffer | Uint8Array
): Promise<LoadedPdfHandle> {
  ensurePdfWorker();
  const source = pdfBytes instanceof Uint8Array ? pdfBytes : new Uint8Array(pdfBytes);
  const cloned = new Uint8Array(source.byteLength);
  cloned.set(source);
  const loadingTask = pdfjsLib.getDocument({
    data: cloned,
    useSystemFonts: true,
  });
  const pdfDoc = await loadingTask.promise;
  return { loadingTask, pdfDoc };
}

/**
 * Safely cleans up a pdfjs-dist v6 loading task handle.
 */
export function destroyPdfHandle(handle?: Partial<LoadedPdfHandle> | null): void {
  if (!handle) return;
  try {
    if (handle.loadingTask && typeof handle.loadingTask.destroy === 'function') {
      void handle.loadingTask.destroy();
    }
  } catch {
    // Ignore cleanup errors on already-disposed tasks
  }
}

export { pdfjsLib };
