import { destroyPdfHandle, loadPdfDocument } from './pdfWorker';

/**
 * Generates a lightweight JPEG thumbnail (~320px width) of Page 1 for Projects & History cards.
 */
export async function generatePdfThumbnail(
  pdfBytes: ArrayBuffer | Uint8Array,
  targetWidth = 320
): Promise<string | undefined> {
  let handle: Awaited<ReturnType<typeof loadPdfDocument>> | null = null;
  try {
    handle = await loadPdfDocument(pdfBytes);
    const page = await handle.pdfDoc.getPage(1);
    const baseViewport = page.getViewport({ scale: 1 });
    const scale = targetWidth / Math.max(1, baseViewport.width);
    const viewport = page.getViewport({ scale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(viewport.width));
    canvas.height = Math.max(1, Math.round(viewport.height));

    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({
      canvasContext: ctx,
      viewport,
      canvas,
    } as any).promise;

    const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
    canvas.width = 0;
    canvas.height = 0;
    return dataUrl;
  } catch {
    return undefined;
  } finally {
    destroyPdfHandle(handle);
  }
}
