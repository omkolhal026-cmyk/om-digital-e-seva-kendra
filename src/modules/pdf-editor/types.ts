export type ToolMode = 'select' | 'text' | 'photo' | 'signature' | 'whiteout';

export type FieldRole = 'fixed' | 'customer';

export type FieldType = 'text' | 'image' | 'whiteout';

export type ImagePreset = 'passport' | 'stamp' | 'signature' | 'custom';

export type ImageFit = 'cover' | 'contain';

export type TextAlign = 'left' | 'center' | 'right';

export type FontFamilyOption =
  | 'Noto Sans Devanagari'
  | 'Noto Serif Devanagari'
  | 'Arial';

export interface PdfField {
  id: string;
  type: FieldType;
  pageNumber: number; // 1-indexed
  /** Percentage 0..100 of visual page width */
  x: number;
  /** Percentage 0..100 of visual page height */
  y: number;
  /** Percentage 0..100 of visual page width */
  width: number;
  /** Percentage 0..100 of visual page height */
  height: number;
  role: FieldRole;
  locked: boolean;
  label: string;

  // Text-specific properties
  text?: string;
  fontFamily?: FontFamilyOption;
  /** Font size in PDF points (pt) */
  fontSize?: number;
  bold?: boolean;
  align?: TextAlign;
  color?: string;
  whiteBg?: boolean;

  // Image-specific properties
  imageDataUrl?: string;
  imagePreset?: ImagePreset;
  imageFit?: ImageFit;
  aspectLocked?: boolean;

  // Whiteout-specific properties
  whiteoutColor?: string;
}

export interface PageMetrics {
  pageNumber: number;
  widthPt: number;
  heightPt: number;
  rotation: number;
}

export interface PdfProject {
  id: string;
  name: string;
  description?: string;
  fileName: string;
  pdfBytes: Uint8Array;
  fields: PdfField[];
  pageCount: number;
  thumbnailDataUrl?: string;
  createdAt: number;
  updatedAt: number;
}

export type FormHistoryAction = 'print' | 'download';

export interface FormHistoryRecord {
  id: string;
  /** Local YYYY-MM-DD key (never UTC) */
  dateKey: string;
  createdAt: number;
  action: FormHistoryAction;
  projectId?: string;
  projectName: string;
  fileName: string;
  customerSummary: string;
  searchableText: string;
  pageCount: number;
  blankPdfBytes: Uint8Array;
  exportedPdfBytes: Uint8Array;
  fields: PdfField[];
  thumbnailDataUrl?: string;
}

export interface PhotoBoxCandidate {
  x: number;
  y: number;
  width: number;
  height: number;
  score: number;
}

export interface SerializedPdfProject {
  id: string;
  name: string;
  description?: string;
  fileName: string;
  pdfBase64: string;
  fields: PdfField[];
  pageCount: number;
  thumbnailDataUrl?: string;
  createdAt: number;
  updatedAt: number;
}

export interface SerializedFormHistoryRecord {
  id: string;
  dateKey: string;
  createdAt: number;
  action: FormHistoryAction;
  projectId?: string;
  projectName: string;
  fileName: string;
  customerSummary: string;
  searchableText: string;
  pageCount: number;
  blankPdfBase64: string;
  exportedPdfBase64: string;
  fields: PdfField[];
  thumbnailDataUrl?: string;
}

export interface ProjectBackupBundle {
  app: 'sevaform-pdf';
  version: number;
  exportedAt: number;
  projects: SerializedPdfProject[];
  formHistory?: SerializedFormHistoryRecord[];
}

export const INK_COLORS = [
  { label: 'Classic Black', value: '#000000' },
  { label: 'Official Blue', value: '#1E3A8A' },
  { label: 'Stamp Red', value: '#B91C1C' },
] as const;

export const FONT_OPTIONS: { label: string; value: FontFamilyOption; sample: string }[] = [
  { label: 'Noto Sans Devanagari', value: 'Noto Sans Devanagari', sample: 'मराठी / ABC' },
  { label: 'Noto Serif Devanagari', value: 'Noto Serif Devanagari', sample: 'मराठी / ABC' },
  { label: 'Arial (English)', value: 'Arial', sample: 'English / 123' },
];
