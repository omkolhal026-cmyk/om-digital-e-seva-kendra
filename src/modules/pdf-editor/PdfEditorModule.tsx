import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist/types/src/display/api';
import {
  ArrowLeft,
  Camera,
  ChevronLeft,
  ChevronRight,
  CopyPlus,
  Download,
  Eraser,
  FileText,
  FileUp,
  FolderOpen,
  History,
  Loader2,
  MousePointer2,
  PanelRightClose,
  PanelRightOpen,
  Printer,
  RotateCcw,
  Save,
  ScanLine,
  Stamp,
  Trash2,
  Type,
  Upload,
  ZoomIn,
  ZoomOut,
  CheckCircle2,
  AlertCircle,
  Info,
} from 'lucide-react';
import type {
  FormHistoryAction,
  FormHistoryRecord,
  PageMetrics,
  PdfField,
  PdfProject,
  ToolMode,
} from './types';
import { destroyPdfHandle, loadPdfDocument, type LoadedPdfHandle } from './utils/pdfWorker';
import {
  cloneToUint8Array,
  deleteFormHistory,
  deleteProject,
  ensureHistoryPdfBytes,
  ensureProjectPdfBytes,
  exportAllDataBackupJson,
  extractCustomerMetadata,
  formatDateKeyDDMMYYYY,
  generateUid,
  getLocalDateKey,
  importAllDataBackupJson,
  listFormHistory,
  listProjects,
  requestPersistentStorage,
  saveFormHistory,
  saveProject,
} from './utils/storage';
import { generatePdfThumbnail } from './utils/thumbnail';
import { detectPassportPhotoBox } from './utils/photoBoxDetector';
import { fileToDataUrl } from './utils/imageProcessor';
import { exportFilledPdf } from './utils/pdfExporter';
import { PdfPageCanvas } from './components/PdfPageCanvas';
import { RightPropertiesPanel } from './components/RightPropertiesPanel';
import { ImageEditorModal } from './components/ImageEditorModal';
import { ProjectsModal } from './components/ProjectsModal';
import { SaveProjectModal, UnsavedChangesModal } from './components/ProjectPromptModals';
import { HistoryModal } from './components/HistoryModal';

interface ToastMessage {
  id: string;
  text: string;
  tone: 'success' | 'error' | 'info';
}

interface PendingGuardAction {
  label: string;
  run: () => void | Promise<void>;
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

function sanitizeFileName(name: string): string {
  return (
    name
      .replace(/[<>:"/\\|?*]+/g, '_')
      .replace(/\s+/g, '_')
      .slice(0, 72) || 'sevaform_filled'
  );
}

function triggerBlobDownload(bytes: ArrayBuffer | Uint8Array, fileName: string): void {
  const safeBytes = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const blob = new Blob([safeBytes.buffer.slice(safeBytes.byteOffset, safeBytes.byteOffset + safeBytes.byteLength) as ArrayBuffer], {
    type: 'application/pdf',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName.endsWith('.pdf') ? fileName : `${fileName}.pdf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 10000);
}

function printPdfBytesViaIframe(bytes: ArrayBuffer | Uint8Array): boolean {
  const safeBytes = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const blob = new Blob([safeBytes.buffer.slice(safeBytes.byteOffset, safeBytes.byteOffset + safeBytes.byteLength) as ArrayBuffer], {
    type: 'application/pdf',
  });
  const url = URL.createObjectURL(blob);

  try {
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '1px';
    iframe.style.height = '1px';
    iframe.style.opacity = '0';
    iframe.style.border = '0';
    iframe.src = url;

    const cleanup = () => {
      window.setTimeout(() => {
        try {
          if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
        } catch {
          // ignore
        }
        URL.revokeObjectURL(url);
      }, 60000);
    };

    iframe.onload = () => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
        cleanup();
      } catch {
        // Fallback: trigger direct download/view if sandboxed iframe blocks print
        const link = document.createElement('a');
        link.href = url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        cleanup();
      }
    };

    document.body.appendChild(iframe);
    return true;
  } catch {
    URL.revokeObjectURL(url);
    return false;
  }
}

interface PdfEditorModuleProps {
  onBack?: () => void;
}

export const PdfEditorModule: React.FC<PdfEditorModuleProps> = ({ onBack }) => {
  // Loaded document state
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const pdfHandleRef = useRef<LoadedPdfHandle | null>(null);
  const [pageCount, setPageCount] = useState<number>(0);
  const [fileName, setFileName] = useState<string>('');
  const [pageMetricsMap, setPageMetricsMap] = useState<Record<number, PageMetrics>>({});

  // Project & fields state
  const [activeProject, setActiveProject] = useState<PdfProject | null>(null);
  const [fields, setFields] = useState<PdfField[]>([]);
  const [isDirty, setIsDirty] = useState<boolean>(false);

  // Canvas interaction state
  const [tool, setTool] = useState<ToolMode>('select');
  const [zoom, setZoom] = useState<number>(1);
  const [selectedFieldId, setSelectedFieldId] = useState<string | null>(null);
  const [editingFieldId, setEditingFieldId] = useState<string | null>(null);
  const [isRightPanelOpen, setIsRightPanelOpen] = useState<boolean>(true);
  const canvasScrollRef = useRef<HTMLDivElement | null>(null);

  // Storage collections
  const [projects, setProjects] = useState<PdfProject[]>([]);
  const [historyRecords, setHistoryRecords] = useState<FormHistoryRecord[]>([]);
  const [todayHistoryCount, setTodayHistoryCount] = useState<number>(0);

  // Modals & busy states
  const [isProjectsOpen, setIsProjectsOpen] = useState<boolean>(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState<boolean>(false);
  const [saveModalMode, setSaveModalMode] = useState<'save' | 'copy' | null>(null);
  const [guardAction, setGuardAction] = useState<PendingGuardAction | null>(null);
  const [isSavingProject, setIsSavingProject] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [isBackupBusy, setIsBackupBusy] = useState<boolean>(false);
  const [isDetectingPhoto, setIsDetectingPhoto] = useState<boolean>(false);
  const [isDragOverUpload, setIsDragOverUpload] = useState<boolean>(false);

  // Image crop / signature modal state
  const [imageModalState, setImageModalState] = useState<{
    fieldId: string;
    sourceDataUrl: string;
    initialMode: 'passport' | 'signature';
  } | null>(null);

  // Toast messages
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Hidden file inputs
  const pdfFileInputRef = useRef<HTMLInputElement | null>(null);
  const imageFileInputRef = useRef<HTMLInputElement | null>(null);
  const backupImportInputRef = useRef<HTMLInputElement | null>(null);
  const pendingImageFieldIdRef = useRef<string | null>(null);

  const notify = useCallback((text: string, tone: 'success' | 'error' | 'info' = 'info') => {
    const id = generateUid('toast');
    setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const refreshProjects = useCallback(async () => {
    try {
      const list = await listProjects();
      setProjects(list);
    } catch (err: any) {
      console.error('[SevaForm PDF] Failed to load saved projects:', err);
      notify(err?.message || 'Failed to load saved projects from storage', 'error');
    }
  }, [notify]);

  const refreshHistory = useCallback(async () => {
    try {
      const all = await listFormHistory();
      const todayKey = getLocalDateKey();
      setHistoryRecords(all);
      setTodayHistoryCount(all.filter((r) => r.dateKey === todayKey).length);
    } catch (err: any) {
      console.error('[SevaForm PDF] Failed to load form history:', err);
      notify(err?.message || 'Failed to load form history from storage', 'error');
    }
  }, [notify]);

  useEffect(() => {
    void requestPersistentStorage();
    void refreshProjects();
    void refreshHistory();
  }, [refreshProjects, refreshHistory]);

  // Cleanup pdfjs handle on unmount
  useEffect(() => {
    return () => {
      destroyPdfHandle(pdfHandleRef.current);
      pdfHandleRef.current = null;
    };
  }, []);

  const loadPdfBufferIntoViewer = useCallback(
    async (bytes: ArrayBuffer | Uint8Array) => {
      destroyPdfHandle(pdfHandleRef.current);
      pdfHandleRef.current = null;
      setPdfDoc(null);
      setPageMetricsMap({});

      const cloned = cloneToUint8Array(bytes);
      const handle = await loadPdfDocument(cloned);
      pdfHandleRef.current = handle;
      setPdfBytes(cloned);
      setPdfDoc(handle.pdfDoc);
      setPageCount(handle.pdfDoc.numPages);
    },
    []
  );

  const runPhotoBoxDetection = useCallback(
    async (bytes: ArrayBuffer | Uint8Array, existingFields: PdfField[], silentIfNotFound: boolean) => {
      setIsDetectingPhoto(true);
      try {
        const candidate = await detectPassportPhotoBox(bytes);
        if (!candidate) {
          if (!silentIfNotFound) {
            notify('No printed photo box detected on Page 1. Click "Add Photo" to place manually.', 'info');
          }
          return;
        }

        const existingPhoto = existingFields.find(
          (f) => f.type === 'image' && f.imagePreset === 'passport'
        );

        if (existingPhoto) {
          setFields((prev) =>
            prev.map((f) =>
              f.id === existingPhoto.id
                ? {
                    ...f,
                    pageNumber: 1,
                    x: candidate.x,
                    y: candidate.y,
                    width: candidate.width,
                    height: candidate.height,
                  }
                : f
            )
          );
          setSelectedFieldId(existingPhoto.id);
          setIsDirty(true);
          notify('Snapped Passport Photo slot to detected box on Page 1', 'success');
        } else {
          const newField: PdfField = {
            id: generateUid('fld'),
            type: 'image',
            pageNumber: 1,
            x: candidate.x,
            y: candidate.y,
            width: candidate.width,
            height: candidate.height,
            role: 'customer',
            locked: false,
            label: 'Passport Photo',
            imagePreset: 'passport',
            imageFit: 'cover',
            aspectLocked: true,
          };
          setFields((prev) => [...prev, newField]);
          setSelectedFieldId(newField.id);
          notify('Passport photo box auto-detected on Page 1', 'success');
        }
      } catch {
        if (!silentIfNotFound) {
          notify('Could not auto-detect photo box on this PDF.', 'error');
        }
      } finally {
        setIsDetectingPhoto(false);
      }
    },
    [notify]
  );

  const performBlankPdfUpload = useCallback(
    async (file: File) => {
      if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
        notify('Please upload a valid .pdf document', 'error');
        return;
      }
      try {
        const rawBytes = await file.arrayBuffer();
        await loadPdfBufferIntoViewer(rawBytes);
        setFileName(file.name);
        setActiveProject(null);
        setFields([]);
        setSelectedFieldId(null);
        setEditingFieldId(null);
        setTool('select');
        setZoom(1);
        setIsDirty(false);
        notify(`Loaded "${file.name}"`, 'success');

        // Auto-detect passport photo box on Page 1
        void runPhotoBoxDetection(rawBytes, [], true);
      } catch (err: any) {
        notify(err?.message || 'Failed to open PDF file', 'error');
      }
    },
    [loadPdfBufferIntoViewer, notify, runPhotoBoxDetection]
  );

  const guardIfDirty = useCallback(
    (actionLabel: string, run: () => void | Promise<void>) => {
      if (!isDirty || !pdfBytes) {
        void run();
        return;
      }
      setGuardAction({ label: actionLabel, run });
    },
    [isDirty, pdfBytes]
  );

  const handlePdfInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    guardIfDirty(`uploading "${file.name}"`, () => performBlankPdfUpload(file));
  };

  const closeCurrentPdf = useCallback(() => {
    destroyPdfHandle(pdfHandleRef.current);
    pdfHandleRef.current = null;
    setPdfBytes(null);
    setPdfDoc(null);
    setPageCount(0);
    setFileName('');
    setPageMetricsMap({});
    setActiveProject(null);
    setFields([]);
    setSelectedFieldId(null);
    setEditingFieldId(null);
    setTool('select');
    setZoom(1);
    setIsDirty(false);
  }, []);

  const handleBackClick = useCallback(() => {
    if (pdfBytes && pdfDoc) {
      guardIfDirty('returning to PDF Form Filler home', closeCurrentPdf);
    } else if (onBack) {
      onBack();
    }
  }, [pdfBytes, pdfDoc, guardIfDirty, closeCurrentPdf, onBack]);

  const handleSlideCanvas = useCallback((direction: 'left' | 'right') => {
    const container = canvasScrollRef.current;
    if (!container) return;
    const delta = direction === 'left' ? -260 : 260;
    container.scrollBy({ left: delta, behavior: 'smooth' });
  }, []);

  // Field operations
  const handleUpdateField = useCallback((id: string, patch: Partial<PdfField>) => {
    setFields((prev) => prev.map((f) => (f.id === id ? { ...f, ...patch } : f)));
    setIsDirty(true);
  }, []);

  const handleDeleteField = useCallback(
    (id: string) => {
      setFields((prev) => {
        const target = prev.find((f) => f.id === id);
        if (!target || target.locked) return prev;
        return prev.filter((f) => f.id !== id);
      });
      setSelectedFieldId((cur) => (cur === id ? null : cur));
      setEditingFieldId((cur) => (cur === id ? null : cur));
      setIsDirty(true);
    },
    []
  );

  const handleDuplicateField = useCallback((id: string) => {
    setFields((prev) => {
      const target = prev.find((f) => f.id === id);
      if (!target) return prev;
      const copy: PdfField = {
        ...target,
        id: generateUid('fld'),
        x: round2(Math.min(96 - target.width, target.x + 2)),
        y: round2(Math.min(96 - target.height, target.y + 2)),
        locked: false,
        label: target.label ? `${target.label} Copy` : 'Field Copy',
      };
      setSelectedFieldId(copy.id);
      return [...prev, copy];
    });
    setIsDirty(true);
  }, []);

  const requestImageUploadForField = useCallback((fieldId: string) => {
    pendingImageFieldIdRef.current = fieldId;
    imageFileInputRef.current?.click();
  }, []);

  const handleImageFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    const fieldId = pendingImageFieldIdRef.current;
    pendingImageFieldIdRef.current = null;
    if (!file || !fieldId) return;

    try {
      const dataUrl = await fileToDataUrl(file);
      const targetField = fields.find((f) => f.id === fieldId);
      const mode: 'passport' | 'signature' =
        targetField?.imagePreset === 'signature' || targetField?.imagePreset === 'stamp'
          ? 'signature'
          : 'passport';
      setImageModalState({
        fieldId,
        sourceDataUrl: dataUrl,
        initialMode: mode,
      });
    } catch {
      notify('Could not read selected image file', 'error');
    }
  };

  const handleCreateFieldAt = useCallback(
    (pageNumber: number, xPct: number, yPct: number, activeTool: ToolMode) => {
      if (activeTool === 'select') return;

      const id = generateUid('fld');
      let newField: PdfField;

      if (activeTool === 'text') {
        const w = 28;
        const h = 3.8;
        newField = {
          id,
          type: 'text',
          pageNumber,
          x: round2(Math.min(100 - w, xPct)),
          y: round2(Math.min(100 - h, yPct)),
          width: w,
          height: h,
          role: 'customer',
          locked: false,
          label: `Text Field ${fields.filter((f) => f.type === 'text').length + 1}`,
          text: '',
          fontFamily: 'Noto Sans Devanagari',
          fontSize: 12,
          bold: false,
          align: 'left',
          color: '#000000',
          whiteBg: false,
        };
        setFields((prev) => [...prev, newField]);
        setSelectedFieldId(id);
        setEditingFieldId(id);
        setTool('select');
        setIsDirty(true);
        return;
      }

      if (activeTool === 'photo') {
        // Default 15% width x 11.50% height per spec
        const w = 15;
        const h = 11.5;
        newField = {
          id,
          type: 'image',
          pageNumber,
          x: round2(Math.min(100 - w, Math.max(0, xPct - w / 2))),
          y: round2(Math.min(100 - h, Math.max(0, yPct - h / 2))),
          width: w,
          height: h,
          role: 'customer',
          locked: false,
          label: 'Passport Photo',
          imagePreset: 'passport',
          imageFit: 'cover',
          aspectLocked: true,
        };
        setFields((prev) => [...prev, newField]);
        setSelectedFieldId(id);
        setTool('select');
        setIsDirty(true);
        requestImageUploadForField(id);
        return;
      }

      if (activeTool === 'signature') {
        const w = 18;
        const h = 6.5;
        newField = {
          id,
          type: 'image',
          pageNumber,
          x: round2(Math.min(100 - w, Math.max(0, xPct - w / 2))),
          y: round2(Math.min(100 - h, Math.max(0, yPct - h / 2))),
          width: w,
          height: h,
          role: 'customer',
          locked: false,
          label: 'Signature / Stamp',
          imagePreset: 'signature',
          imageFit: 'contain',
          aspectLocked: false,
        };
        setFields((prev) => [...prev, newField]);
        setSelectedFieldId(id);
        setTool('select');
        setIsDirty(true);
        requestImageUploadForField(id);
        return;
      }

      // whiteout
      const w = 18;
      const h = 3.5;
      newField = {
        id,
        type: 'whiteout',
        pageNumber,
        x: round2(Math.min(100 - w, xPct)),
        y: round2(Math.min(100 - h, yPct)),
        width: w,
        height: h,
        role: 'fixed',
        locked: false,
        label: 'Whiteout Box',
        whiteoutColor: '#FFFFFF',
      };
      setFields((prev) => [...prev, newField]);
      setSelectedFieldId(id);
      setTool('select');
      setIsDirty(true);
    },
    [fields, requestImageUploadForField]
  );

  // Clicking "Add Passport Photo" toolbar button: if a photo slot already exists, open upload picker directly!
  const handlePassportPhotoToolClick = () => {
    const existingPhoto = fields.find(
      (f) => f.type === 'image' && f.imagePreset === 'passport'
    );
    if (existingPhoto) {
      setSelectedFieldId(existingPhoto.id);
      setTool('select');
      requestImageUploadForField(existingPhoto.id);
      return;
    }
    setTool((prev) => (prev === 'photo' ? 'select' : 'photo'));
  };

  // Save Project / Save As Copy
  const persistProject = useCallback(
    async (name: string, description: string, asCopy: boolean): Promise<boolean> => {
      if (!pdfBytes) return false;
      setIsSavingProject(true);
      try {
        const thumb =
          (!asCopy && activeProject?.thumbnailDataUrl) ||
          (await generatePdfThumbnail(pdfBytes, 320));
        const now = Date.now();
        const project: PdfProject = {
          id: !asCopy && activeProject ? activeProject.id : generateUid('proj'),
          name,
          description,
          fileName: fileName || `${sanitizeFileName(name)}.pdf`,
          pdfBytes: cloneToUint8Array(pdfBytes),
          fields: fields.map((f) => ({ ...f })),
          pageCount: Math.max(1, pageCount),
          thumbnailDataUrl: thumb,
          createdAt: !asCopy && activeProject ? activeProject.createdAt : now,
          updatedAt: now,
        };
        const { project: saved, syncedToServer, serverError } = await saveProject(project);
        setActiveProject(saved);
        setIsDirty(false);
        // Immediately reflect saved project in UI list before/while refreshing
        setProjects((prev) => [saved, ...prev.filter((p) => p.id !== saved.id)]);
        await refreshProjects();

        if (syncedToServer) {
          notify(
            asCopy ? `Saved copy "${saved.name}" to database` : `Project "${saved.name}" saved`,
            'success'
          );
        } else {
          notify(
            `Saved "${saved.name}" locally (server sync failed: ${serverError || 'offline'})`,
            'info'
          );
        }
        return true;
      } catch (err: any) {
        console.error('[SevaForm PDF] Failed to save project:', err);
        notify(err?.message || 'Failed to save project', 'error');
        return false;
      } finally {
        setIsSavingProject(false);
      }
    },
    [pdfBytes, activeProject, fileName, fields, pageCount, refreshProjects, notify]
  );

  const handleQuickSave = useCallback(async () => {
    if (!pdfBytes || isSavingProject) return;
    if (activeProject) {
      await persistProject(activeProject.name, activeProject.description || '', false);
    } else {
      setSaveModalMode('save');
    }
  }, [pdfBytes, isSavingProject, activeProject, persistProject]);

  const handleOpenProject = useCallback(
    (proj: PdfProject) => {
      const loadIt = async () => {
        try {
          const fullProj = await ensureProjectPdfBytes(proj);
          await loadPdfBufferIntoViewer(fullProj.pdfBytes);
          setActiveProject(fullProj);
          setFileName(fullProj.fileName);
          setFields(fullProj.fields.map((f) => ({ ...f })));
          setSelectedFieldId(null);
          setEditingFieldId(null);
          setTool('select');
          setZoom(1);
          setIsDirty(false);
          setIsProjectsOpen(false);
          notify(`Opened project "${fullProj.name}"`, 'success');
        } catch (err: any) {
          console.error('[SevaForm PDF] Failed to open saved project:', err);
          notify(err?.message || 'Failed to open saved project', 'error');
        }
      };
      guardIfDirty(`opening "${proj.name}"`, loadIt);
    },
    [guardIfDirty, loadPdfBufferIntoViewer, notify]
  );

  const handleResetToSaved = () => {
    if (!activeProject) return;
    setFields(activeProject.fields.map((f) => ({ ...f })));
    setSelectedFieldId(null);
    setEditingFieldId(null);
    setIsDirty(false);
    notify('Reset fields to last saved project state', 'info');
  };

  const handleClearCustomerFields = () => {
    setFields((prev) =>
      prev.map((f) => {
        if (f.role !== 'customer') return f;
        if (f.type === 'text') return { ...f, text: '' };
        if (f.type === 'image') return { ...f, imageDataUrl: undefined };
        return f;
      })
    );
    setSelectedFieldId(null);
    setEditingFieldId(null);
    setIsDirty(true);
    notify('Cleared customer values (Fixed fields & layout preserved)', 'info');
  };

  // Export, Print & Download + Non-Blocking History Archival
  const archiveHistoryNonBlocking = useCallback(
    (action: FormHistoryAction, exportedBytes: Uint8Array) => {
      if (!pdfBytes) return;
      const blankCopy = cloneToUint8Array(pdfBytes);
      const exportedCopy = cloneToUint8Array(exportedBytes);
      const fieldsCopy = fields.map((f) => ({ ...f }));
      const projName = activeProject?.name || fileName.replace(/\.pdf$/i, '') || 'Filled Form';
      const curFileName = fileName || 'form.pdf';
      const dateKey = getLocalDateKey();
      const { customerSummary, searchableText } = extractCustomerMetadata(
        fieldsCopy,
        projName,
        curFileName
      );

      void (async () => {
        try {
          const thumb = await generatePdfThumbnail(exportedCopy, 260);
          const record: FormHistoryRecord = {
            id: generateUid('hist'),
            dateKey,
            createdAt: Date.now(),
            action,
            projectId: activeProject?.id,
            projectName: projName,
            fileName: curFileName,
            customerSummary,
            searchableText,
            pageCount: Math.max(1, pageCount),
            blankPdfBytes: blankCopy,
            exportedPdfBytes: exportedCopy,
            fields: fieldsCopy,
            thumbnailDataUrl: thumb,
          };
          const { record: savedRecord, syncedToServer } = await saveFormHistory(record);
          setHistoryRecords((prev) => [savedRecord, ...prev.filter((r) => r.id !== savedRecord.id)]);
          await refreshHistory();
          notify(
            syncedToServer
              ? `Saved to History (${formatDateKeyDDMMYYYY(dateKey)})`
              : `Saved locally to History (${formatDateKeyDDMMYYYY(dateKey)})`,
            'success'
          );
        } catch (err: any) {
          console.error('[SevaForm PDF] Failed to archive form history:', err);
          notify(
            err?.message || 'Form exported, but could not archive to History storage',
            'error'
          );
        }
      })();
    },
    [pdfBytes, fields, activeProject, fileName, pageCount, refreshHistory, notify]
  );

  const handleExportAction = async (action: FormHistoryAction) => {
    if (!pdfBytes || isExporting) return;
    setEditingFieldId(null);
    setIsExporting(true);
    try {
      const exportedBytes = await exportFilledPdf(pdfBytes, fields);
      const projName = activeProject?.name || fileName.replace(/\.pdf$/i, '') || 'sevaform';
      const { customerSummary } = extractCustomerMetadata(fields, projName, fileName);
      const outName = `${sanitizeFileName(customerSummary)}-${getLocalDateKey()}.pdf`;

      if (action === 'download') {
        triggerBlobDownload(exportedBytes, outName);
      } else {
        printPdfBytesViaIframe(exportedBytes);
      }

      archiveHistoryNonBlocking(action, exportedBytes);
    } catch (err: any) {
      notify(err?.message || 'Failed to generate PDF', 'error');
    } finally {
      setIsExporting(false);
    }
  };

  // Unified Export All Data (.json) & Import Backup (.json)
  const handleExportAllData = useCallback(async () => {
    if (isBackupBusy) return;
    setIsBackupBusy(true);
    try {
      const { json, projectCount, historyCount } = await exportAllDataBackupJson();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const dateStr = getLocalDateKey();
      a.download = `sevaform-pdf-all-data-${dateStr}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 10000);
      notify(
        `Exported ${projectCount} project(s) & ${historyCount} history record(s)`,
        'success'
      );
    } catch (err: any) {
      console.error('[SevaForm PDF] Export all backup failed:', err);
      notify(err?.message || 'Failed to export backup file', 'error');
    } finally {
      setIsBackupBusy(false);
    }
  }, [isBackupBusy, notify]);

  const handleImportAllBackupFile = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      setIsBackupBusy(true);
      try {
        const text = await file.text();
        const { projectsImported, historyImported } = await importAllDataBackupJson(text);
        await Promise.all([refreshProjects(), refreshHistory()]);
        notify(
          `Imported ${projectsImported} project(s) & ${historyImported} history record(s)`,
          'success'
        );
      } catch (err: any) {
        console.error('[SevaForm PDF] Import backup failed:', err);
        notify(err?.message || 'Failed to import backup file', 'error');
      } finally {
        setIsBackupBusy(false);
      }
    },
    [notify, refreshHistory, refreshProjects]
  );

  // Open a History Record back into Editor
  const handleOpenHistoryInEditor = useCallback(
    (record: FormHistoryRecord) => {
      const loadIt = async () => {
        try {
          const fullRecord = await ensureHistoryPdfBytes(record);
          await loadPdfBufferIntoViewer(fullRecord.blankPdfBytes);
          const matchingProject = fullRecord.projectId
            ? projects.find((p) => p.id === fullRecord.projectId) || null
            : null;
          setActiveProject(matchingProject);
          setFileName(fullRecord.fileName);
          setFields(fullRecord.fields.map((f) => ({ ...f })));
          setSelectedFieldId(null);
          setEditingFieldId(null);
          setTool('select');
          setZoom(1);
          setIsDirty(false);
          setIsHistoryOpen(false);
          notify(`Loaded "${fullRecord.customerSummary}" into editor`, 'success');
        } catch (err: any) {
          console.error('[SevaForm PDF] Failed to open history form:', err);
          notify(err?.message || 'Failed to open history form', 'error');
        }
      };
      guardIfDirty('opening history record in editor', loadIt);
    },
    [guardIfDirty, loadPdfBufferIntoViewer, notify, projects]
  );

  // Global keyboard shortcuts (Ctrl/Cmd+S, Escape, Delete/Backspace, Arrow nudge)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // Save shortcut works anywhere inside editor when no image modal is open
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        if (!pdfBytes) return;
        e.preventDefault();
        void handleQuickSave();
        return;
      }

      if (imageModalState || isProjectsOpen || isHistoryOpen || saveModalMode || guardAction) {
        return;
      }

      const activeTag = (document.activeElement?.tagName || '').toLowerCase();
      const isTyping =
        activeTag === 'input' ||
        activeTag === 'textarea' ||
        activeTag === 'select' ||
        (document.activeElement as HTMLElement)?.isContentEditable;

      if (e.key === 'Escape') {
        setEditingFieldId(null);
        setSelectedFieldId(null);
        setTool('select');
        return;
      }

      if (isTyping || !selectedFieldId) return;

      const selected = fields.find((f) => f.id === selectedFieldId);
      if (!selected) return;

      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (!selected.locked) {
          e.preventDefault();
          handleDeleteField(selected.id);
        }
        return;
      }

      if (
        !selected.locked &&
        (e.key === 'ArrowUp' ||
          e.key === 'ArrowDown' ||
          e.key === 'ArrowLeft' ||
          e.key === 'ArrowRight')
      ) {
        e.preventDefault();
        const stepPx = e.shiftKey ? 5 : 1;
        const metrics = pageMetricsMap[selected.pageNumber];
        const renderedW = 794 * zoom;
        const renderedH = metrics
          ? renderedW * (metrics.heightPt / Math.max(1, metrics.widthPt))
          : renderedW * 1.414;

        const dxPct = (stepPx / renderedW) * 100;
        const dyPct = (stepPx / renderedH) * 100;

        let nx = selected.x;
        let ny = selected.y;
        if (e.key === 'ArrowLeft') nx = Math.max(0, selected.x - dxPct);
        if (e.key === 'ArrowRight') nx = Math.min(100 - selected.width, selected.x + dxPct);
        if (e.key === 'ArrowUp') ny = Math.max(0, selected.y - dyPct);
        if (e.key === 'ArrowDown') ny = Math.min(100 - selected.height, selected.y + dyPct);

        handleUpdateField(selected.id, { x: round2(nx), y: round2(ny) });
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    pdfBytes,
    handleQuickSave,
    imageModalState,
    isProjectsOpen,
    isHistoryOpen,
    saveModalMode,
    guardAction,
    selectedFieldId,
    fields,
    pageMetricsMap,
    zoom,
    handleDeleteField,
    handleUpdateField,
  ]);

  const handlePageMetrics = useCallback((metrics: PageMetrics) => {
    setPageMetricsMap((prev) => {
      const existing = prev[metrics.pageNumber];
      if (
        existing &&
        existing.widthPt === metrics.widthPt &&
        existing.heightPt === metrics.heightPt &&
        existing.rotation === metrics.rotation
      ) {
        return prev;
      }
      return { ...prev, [metrics.pageNumber]: metrics };
    });
  }, []);

  const selectedField = useMemo(
    () => fields.find((f) => f.id === selectedFieldId) || null,
    [fields, selectedFieldId]
  );

  // Compute physical aspect ratio for ImageEditorModal target box
  const imageModalTargetAspect = useMemo(() => {
    if (!imageModalState) return 0.78;
    const fld = fields.find((f) => f.id === imageModalState.fieldId);
    if (!fld) return 0.78;
    const metrics = pageMetricsMap[fld.pageNumber];
    const pageW = metrics?.widthPt || 595;
    const pageH = metrics?.heightPt || 842;
    const boxW = pageW * (fld.width / 100);
    const boxH = pageH * (fld.height / 100);
    return boxW / Math.max(1, boxH);
  }, [imageModalState, fields, pageMetricsMap]);

  const imageModalFieldLabel = useMemo(() => {
    if (!imageModalState) return '';
    return fields.find((f) => f.id === imageModalState.fieldId)?.label || 'Photo / Stamp';
  }, [imageModalState, fields]);

  const pageNumbers = useMemo(
    () => Array.from({ length: pageCount }, (_, i) => i + 1),
    [pageCount]
  );

  return (
    <div className="h-full w-full flex flex-col min-h-0 overflow-hidden bg-slate-100 text-slate-900 relative">
      {/* Hidden File Inputs */}
      <input
        ref={pdfFileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        onChange={handlePdfInputChange}
        className="hidden"
      />
      <input
        ref={imageFileInputRef}
        type="file"
        accept="image/*"
        onChange={handleImageFileSelected}
        className="hidden"
      />
      <input
        ref={backupImportInputRef}
        type="file"
        accept=".json,application/json"
        onChange={handleImportAllBackupFile}
        className="hidden"
      />

      {/* TOP COMMAND BAR */}
      <header className="bg-white border-b border-slate-200 px-3.5 py-2 flex items-center justify-between gap-3 shrink-0 overflow-x-auto">
        <div className="flex items-center gap-2.5 min-w-0 shrink-0">
          {(Boolean(pdfBytes && pdfDoc) || Boolean(onBack)) && (
            <button
              type="button"
              onClick={handleBackClick}
              title={
                pdfBytes && pdfDoc
                  ? 'मागे जा (Back to PDF Projects / Home)'
                  : 'डॅशबोर्डवर मागे जा (Back to Dashboard)'
              }
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-800 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-slate-700" />
              <span>Back</span>
            </button>
          )}

          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-blue-700 text-white flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4" />
            </div>
            <div className="leading-tight">
              <div className="text-xs font-bold text-slate-900 whitespace-nowrap">
                SevaForm PDF
              </div>
              <div className="text-[11px] text-slate-500 max-w-[190px] truncate">
                {activeProject?.name || fileName || 'Blank PDF Form Filler'}
                {isDirty && <span className="text-amber-600 font-semibold ml-1">· Unsaved</span>}
              </div>
            </div>
          </div>

          <div className="h-5 w-px bg-slate-200 mx-0.5" />

          <button
            type="button"
            onClick={() => pdfFileInputRef.current?.click()}
            className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <FileUp className="w-3.5 h-3.5 text-blue-700" />
            <span>Upload PDF</span>
          </button>

          <button
            type="button"
            onClick={() => {
              void refreshProjects();
              setIsProjectsOpen(true);
            }}
            className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <FolderOpen className="w-3.5 h-3.5 text-slate-600" />
            <span>Projects</span>
            <span className="font-mono tabular-nums text-[11px] text-slate-500">
              ({projects.length})
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              void refreshHistory();
              setIsHistoryOpen(true);
            }}
            title={`Date-Wise Form History (${todayHistoryCount} today · ${historyRecords.length} total saved)`}
            className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <History className="w-3.5 h-3.5 text-slate-600" />
            <span>History</span>
            <span className="font-mono tabular-nums text-[11px] text-blue-700 font-bold">
              ({historyRecords.length})
            </span>
          </button>

          <div className="h-5 w-px bg-slate-200 mx-0.5 hidden sm:block" />

          <button
            type="button"
            disabled={isBackupBusy}
            onClick={() => void handleExportAllData()}
            className="px-2 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 disabled:opacity-45 text-xs font-semibold text-slate-700 flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
            title="Export all Saved Projects and Form History to a single .json backup file"
          >
            {isBackupBusy ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5 text-slate-600" />
            )}
            <span className="hidden lg:inline">Export All (.json)</span>
          </button>

          <button
            type="button"
            disabled={isBackupBusy}
            onClick={() => backupImportInputRef.current?.click()}
            className="px-2 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 disabled:opacity-45 text-xs font-semibold text-slate-700 flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
            title="Import Saved Projects and Form History from a .json backup file"
          >
            <Upload className="w-3.5 h-3.5 text-slate-600" />
            <span className="hidden lg:inline">Import Backup</span>
          </button>
        </div>

        {/* Right Project & Export Actions */}
        <div className="flex items-center gap-1.5 shrink-0">
          {pdfBytes && (
            <>
              <button
                type="button"
                onClick={() => void handleQuickSave()}
                className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                title="Save Project (Ctrl/Cmd+S)"
              >
                <Save className="w-3.5 h-3.5 text-blue-700" />
                <span>Save</span>
              </button>

              <button
                type="button"
                onClick={() => setSaveModalMode('copy')}
                className="px-2 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
                title="Save As Copy"
              >
                <CopyPlus className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">Save Copy</span>
              </button>

              {activeProject && (
                <button
                  type="button"
                  onClick={handleResetToSaved}
                  disabled={!isDirty}
                  className="px-2 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 text-xs font-semibold text-slate-700 flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
                  title="Reset to last saved project state"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span className="hidden xl:inline">Reset</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleClearCustomerFields}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-amber-50 hover:border-amber-300 text-xs font-semibold text-slate-700 hover:text-amber-900 flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
                title="Clear all Customer fields for next applicant while keeping Fixed fields"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear Customer</span>
              </button>

              <div className="h-5 w-px bg-slate-200 mx-0.5" />

              <button
                type="button"
                disabled={isExporting}
                onClick={() => void handleExportAction('print')}
                className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-50 text-xs font-semibold text-slate-900 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              >
                {isExporting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Printer className="w-3.5 h-3.5 text-slate-700" />
                )}
                <span>Print PDF</span>
              </button>

              <button
                type="button"
                disabled={isExporting}
                onClick={() => void handleExportAction('download')}
                className="px-3 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow-xs transition-colors"
              >
                {isExporting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>Download PDF</span>
              </button>
            </>
          )}
        </div>
      </header>

      {/* SECONDARY TOOL STRIP (Visible when PDF is open) */}
      {pdfBytes && (
        <div className="bg-slate-50 border-b border-slate-200 px-3.5 py-1.5 flex items-center justify-between gap-3 shrink-0 overflow-x-auto">
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setTool('select')}
              className={`px-2.5 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                tool === 'select'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-700 hover:bg-slate-200/80'
              }`}
            >
              <MousePointer2 className="w-3.5 h-3.5" />
              <span>Select / Move</span>
            </button>

            <button
              type="button"
              onClick={() => setTool((t) => (t === 'text' ? 'select' : 'text'))}
              className={`px-2.5 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                tool === 'text'
                  ? 'bg-blue-700 text-white'
                  : 'text-slate-700 hover:bg-slate-200/80'
              }`}
            >
              <Type className="w-3.5 h-3.5" />
              <span>Add Text</span>
            </button>

            <button
              type="button"
              onClick={handlePassportPhotoToolClick}
              className={`px-2.5 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                tool === 'photo'
                  ? 'bg-blue-700 text-white'
                  : 'text-slate-700 hover:bg-slate-200/80'
              }`}
              title="Place a passport photo box, or click directly to upload into existing photo box"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>Passport Photo</span>
            </button>

            <button
              type="button"
              onClick={() => setTool((t) => (t === 'signature' ? 'select' : 'signature'))}
              className={`px-2.5 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                tool === 'signature'
                  ? 'bg-blue-700 text-white'
                  : 'text-slate-700 hover:bg-slate-200/80'
              }`}
            >
              <Stamp className="w-3.5 h-3.5" />
              <span>Signature / Stamp</span>
            </button>

            <button
              type="button"
              onClick={() => setTool((t) => (t === 'whiteout' ? 'select' : 'whiteout'))}
              className={`px-2.5 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                tool === 'whiteout'
                  ? 'bg-blue-700 text-white'
                  : 'text-slate-700 hover:bg-slate-200/80'
              }`}
            >
              <Eraser className="w-3.5 h-3.5" />
              <span>Whiteout</span>
            </button>

            <div className="h-4 w-px bg-slate-300 mx-1" />

            <button
              type="button"
              disabled={isDetectingPhoto}
              onClick={() => void runPhotoBoxDetection(pdfBytes, fields, false)}
              className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-blue-50 hover:border-blue-300 text-xs font-semibold text-slate-700 hover:text-blue-800 flex items-center gap-1.5 whitespace-nowrap transition-colors disabled:opacity-50"
            >
              {isDetectingPhoto ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <ScanLine className="w-3.5 h-3.5 text-blue-700" />
              )}
              <span>Auto-Detect Photo Box</span>
            </button>
          </div>

          {/* Slide & Zoom Controls */}
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => handleSlideCanvas('left')}
                className="px-2 py-1 rounded-md border border-slate-300 bg-white hover:bg-blue-50 hover:border-blue-300 text-xs font-semibold text-slate-700 hover:text-blue-800 flex items-center gap-1 whitespace-nowrap transition-colors cursor-pointer"
                title="डावीकडे सरकवा (Slide PDF Left)"
              >
                <ChevronLeft className="w-3.5 h-3.5 text-blue-700" />
                <span>Left</span>
              </button>
              <button
                type="button"
                onClick={() => handleSlideCanvas('right')}
                className="px-2 py-1 rounded-md border border-slate-300 bg-white hover:bg-blue-50 hover:border-blue-300 text-xs font-semibold text-slate-700 hover:text-blue-800 flex items-center gap-1 whitespace-nowrap transition-colors cursor-pointer"
                title="उजवीकडे सरकवा (Slide PDF Right)"
              >
                <span>Right</span>
                <ChevronRight className="w-3.5 h-3.5 text-blue-700" />
              </button>
            </div>

            <div className="h-4 w-px bg-slate-300 mx-0.5" />

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.1).toFixed(2))))}
                className="p-1 rounded border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 cursor-pointer"
                title="Zoom Out"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setZoom(1)}
                className="px-2 py-1 rounded border border-slate-200 bg-white hover:bg-slate-100 text-[11px] font-mono tabular-nums font-semibold text-slate-700 min-w-[52px] cursor-pointer"
                title="Reset Zoom to 100%"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.1).toFixed(2))))}
                className="p-1 rounded border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 cursor-pointer"
                title="Zoom In"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="h-4 w-px bg-slate-300 mx-0.5" />

            <button
              type="button"
              onClick={() => setIsRightPanelOpen((open) => !open)}
              className={`px-2 py-1 rounded-md border text-xs font-semibold flex items-center gap-1 whitespace-nowrap transition-colors cursor-pointer ${
                isRightPanelOpen
                  ? 'border-slate-300 bg-white hover:bg-slate-100 text-slate-700'
                  : 'border-blue-300 bg-blue-50 hover:bg-blue-100 text-blue-800'
              }`}
              title={
                isRightPanelOpen
                  ? 'उजवे पॅनल लपवा (Slide Properties Panel Out)'
                  : 'उजवे पॅनल दाखवा (Slide Properties Panel In)'
              }
            >
              {isRightPanelOpen ? (
                <PanelRightClose className="w-3.5 h-3.5" />
              ) : (
                <PanelRightOpen className="w-3.5 h-3.5" />
              )}
              <span className="hidden md:inline">{isRightPanelOpen ? 'Hide Panel' : 'Show Panel'}</span>
            </button>
          </div>
        </div>
      )}

      {/* MAIN WORKSPACE */}
      {!pdfBytes || !pdfDoc ? (
        /* EMPTY / START WORKSPACE */
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragOverUpload(true);
          }}
          onDragLeave={() => setIsDragOverUpload(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragOverUpload(false);
            const file = e.dataTransfer.files?.[0];
            if (file) void performBlankPdfUpload(file);
          }}
          className="flex-1 overflow-y-auto p-6 md:p-10 flex flex-col items-center justify-center"
        >
          <div className="w-full max-w-3xl space-y-6">
            <div
              className={`rounded-xl border-2 border-dashed p-10 text-center transition-colors bg-white ${
                isDragOverUpload ? 'border-blue-600 bg-blue-50/40' : 'border-slate-300'
              }`}
            >
              <div className="w-12 h-12 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center mx-auto mb-4">
                <FileUp className="w-6 h-6" />
              </div>
              <h2 className="text-lg font-bold text-slate-900">
                Upload a Blank PDF Form to Start Filling
              </h2>
              <p className="text-xs text-slate-600 mt-1.5 max-w-lg mx-auto leading-relaxed">
                Supports Marathi (Devanagari) & English text, automatic Passport Photo box
                detection, interactive photo crop & brighten, stamp/signature background removal,
                reusable form projects, and automatic date-wise history.
              </p>

              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => pdfFileInputRef.current?.click()}
                  className="px-5 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold flex items-center gap-2 shadow-xs transition-colors"
                >
                  <FileUp className="w-4 h-4" />
                  <span>Select Blank PDF File</span>
                </button>
                {projects.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setIsProjectsOpen(true)}
                    className="px-4 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 flex items-center gap-2 transition-colors"
                  >
                    <FolderOpen className="w-4 h-4 text-slate-600" />
                    <span>Open Saved Project ({projects.length})</span>
                  </button>
                )}
                {historyRecords.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setIsHistoryOpen(true)}
                    className="px-4 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 flex items-center gap-2 transition-colors"
                  >
                    <History className="w-4 h-4 text-slate-600" />
                    <span>View History ({todayHistoryCount} today)</span>
                  </button>
                )}
              </div>
            </div>

            {projects.length > 0 && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                    Recent Saved Projects
                  </h3>
                  <button
                    type="button"
                    onClick={() => setIsProjectsOpen(true)}
                    className="text-xs font-semibold text-blue-700 hover:underline"
                  >
                    Manage All Projects
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {projects.slice(0, 3).map((proj) => (
                    <button
                      key={proj.id}
                      type="button"
                      onClick={() => handleOpenProject(proj)}
                      className="rounded-lg border border-slate-200 bg-white hover:border-blue-500 p-3 text-left flex items-center gap-3 transition-colors"
                    >
                      <div className="w-11 h-14 rounded border border-slate-200 bg-slate-50 overflow-hidden shrink-0 flex items-center justify-center">
                        {proj.thumbnailDataUrl ? (
                          <img
                            src={proj.thumbnailDataUrl}
                            alt={proj.name}
                            className="w-full h-full object-contain"
                          />
                        ) : (
                          <FileText className="w-4 h-4 text-slate-400" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 truncate">{proj.name}</div>
                        <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                          {proj.pageCount}p · {proj.fields.length} fields
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* ACTIVE EDITOR WORKSPACE (Scrollable Multi-Page Canvas + Right Properties Panel) */
        <div className="flex-1 flex min-h-0 overflow-hidden">
          <div
            ref={canvasScrollRef}
            onClick={() => {
              if (tool === 'select') {
                setSelectedFieldId(null);
                setEditingFieldId(null);
              }
            }}
            className="flex-1 overflow-auto bg-slate-200/80 p-6"
          >
            <div className="min-w-max mx-auto flex flex-col items-center gap-8">
              {tool !== 'select' && (
                <div className="sticky top-0 z-30 bg-slate-900 text-white text-xs font-medium px-3.5 py-1.5 rounded-lg shadow flex items-center gap-2">
                  <span>
                    Click anywhere on a PDF page to place{' '}
                    <strong>
                      {tool === 'text'
                        ? 'Text Field'
                        : tool === 'photo'
                        ? 'Passport Photo'
                        : tool === 'signature'
                        ? 'Signature / Stamp'
                        : 'Whiteout Box'}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setTool('select');
                    }}
                    className="ml-1 text-[11px] underline text-sky-300 hover:text-white"
                  >
                    Cancel (Esc)
                  </button>
                </div>
              )}

              {pageNumbers.map((pageNum) => (
                <div key={pageNum} onClick={(e) => e.stopPropagation()}>
                  <PdfPageCanvas
                    pdfDoc={pdfDoc}
                    pageNumber={pageNum}
                    zoom={zoom}
                    tool={tool}
                    fields={fields.filter((f) => f.pageNumber === pageNum)}
                    selectedFieldId={selectedFieldId}
                    editingFieldId={editingFieldId}
                    onSelectField={setSelectedFieldId}
                    onStartEditingField={setEditingFieldId}
                    onUpdateField={handleUpdateField}
                    onCreateFieldAt={handleCreateFieldAt}
                    onRequestImageUpload={requestImageUploadForField}
                    onPageMetrics={handlePageMetrics}
                  />
                </div>
              ))}
            </div>
          </div>

          {isRightPanelOpen && (
            <RightPropertiesPanel
              fields={fields}
              selectedField={selectedField}
              onSelectField={(id) => {
                setSelectedFieldId(id);
                setEditingFieldId(null);
              }}
              onUpdateField={handleUpdateField}
              onDeleteField={handleDeleteField}
              onDuplicateField={handleDuplicateField}
              onRequestImageUpload={requestImageUploadForField}
              onClearCustomerFields={handleClearCustomerFields}
            />
          )}
        </div>
      )}

      {/* MODALS */}
      {imageModalState && (
        <ImageEditorModal
          sourceDataUrl={imageModalState.sourceDataUrl}
          initialMode={imageModalState.initialMode}
          targetAspectRatio={imageModalTargetAspect}
          fieldLabel={imageModalFieldLabel}
          onApply={({ dataUrl, fit, preset }) => {
            handleUpdateField(imageModalState.fieldId, {
              imageDataUrl: dataUrl,
              imageFit: fit,
              imagePreset: preset,
            });
            setImageModalState(null);
            notify('Image applied to PDF field', 'success');
          }}
          onCancel={() => setImageModalState(null)}
        />
      )}

      {isProjectsOpen && (
        <ProjectsModal
          projects={projects}
          activeProjectId={activeProject?.id || null}
          onOpenProject={handleOpenProject}
          onDeleteProject={async (id) => {
            try {
              await deleteProject(id);
              setProjects((prev) => prev.filter((p) => p.id !== id));
              if (activeProject?.id === id) setActiveProject(null);
              await refreshProjects();
              notify('Project deleted', 'success');
            } catch (err: any) {
              console.error('[SevaForm PDF] Failed to delete project:', err);
              notify(err?.message || 'Failed to delete project', 'error');
            }
          }}
          onRefreshProjects={refreshProjects}
          onRefreshHistory={refreshHistory}
          onNotify={notify}
          onClose={() => setIsProjectsOpen(false)}
        />
      )}

      {isHistoryOpen && (
        <HistoryModal
          records={historyRecords}
          onRePrint={async (rec) => {
            try {
              const full = await ensureHistoryPdfBytes(rec);
              printPdfBytesViaIframe(full.exportedPdfBytes);
            } catch (err: any) {
              notify(err?.message || 'Could not load PDF for re-print', 'error');
            }
          }}
          onReDownload={async (rec) => {
            try {
              const full = await ensureHistoryPdfBytes(rec);
              const outName = `${sanitizeFileName(full.customerSummary)}-${full.dateKey}.pdf`;
              triggerBlobDownload(full.exportedPdfBytes, outName);
            } catch (err: any) {
              notify(err?.message || 'Could not load PDF for re-download', 'error');
            }
          }}
          onOpenInEditor={handleOpenHistoryInEditor}
          onDeleteRecord={async (id) => {
            try {
              await deleteFormHistory(id);
              setHistoryRecords((prev) => prev.filter((r) => r.id !== id));
              await refreshHistory();
              notify('History entry deleted', 'success');
            } catch (err: any) {
              console.error('[SevaForm PDF] Failed to delete history entry:', err);
              notify(err?.message || 'Failed to delete history entry', 'error');
            }
          }}
          onExportAllData={handleExportAllData}
          onImportAllData={() => backupImportInputRef.current?.click()}
          onClose={() => setIsHistoryOpen(false)}
        />
      )}

      {saveModalMode && (
        <SaveProjectModal
          mode={saveModalMode}
          initialName={activeProject?.name || fileName.replace(/\.pdf$/i, '') || ''}
          initialDescription={activeProject?.description || ''}
          isSaving={isSavingProject}
          onConfirm={async (name, description) => {
            const ok = await persistProject(name, description, saveModalMode === 'copy');
            if (ok) {
              setSaveModalMode(null);
              if (guardAction) {
                const pending = guardAction;
                setGuardAction(null);
                await pending.run();
              }
            }
          }}
          onCancel={() => {
            setSaveModalMode(null);
            setGuardAction(null);
          }}
        />
      )}

      {guardAction && !saveModalMode && (
        <UnsavedChangesModal
          actionLabel={guardAction.label}
          onSaveAndContinue={async () => {
            if (activeProject) {
              const ok = await persistProject(
                activeProject.name,
                activeProject.description || '',
                false
              );
              if (ok) {
                const pending = guardAction;
                setGuardAction(null);
                await pending.run();
              }
            } else {
              setSaveModalMode('save');
            }
          }}
          onDiscardAndContinue={async () => {
            const pending = guardAction;
            setGuardAction(null);
            setIsDirty(false);
            await pending.run();
          }}
          onCancel={() => setGuardAction(null)}
        />
      )}

      {/* FLOATING TOAST STACK */}
      {toasts.length > 0 && (
        <div className="fixed bottom-4 right-4 z-[70] flex flex-col gap-2 pointer-events-none">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`pointer-events-auto px-3.5 py-2.5 rounded-lg shadow-lg border text-xs font-semibold flex items-center gap-2 ${
                t.tone === 'success'
                  ? 'bg-emerald-950 text-emerald-50 border-emerald-700'
                  : t.tone === 'error'
                  ? 'bg-red-950 text-red-50 border-red-700'
                  : 'bg-slate-900 text-slate-50 border-slate-700'
              }`}
            >
              {t.tone === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : t.tone === 'error' ? (
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
              ) : (
                <Info className="w-4 h-4 text-sky-400 shrink-0" />
              )}
              <span>{t.text}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
