export type DocumentCategory =
  | "Identity"
  | "Finance"
  | "Tax"
  | "Medical"
  | "Education"
  | "Legal"
  | "Work"
  | "Travel"
  | "Other";

export type FileKind = "pdf" | "doc" | "text" | "image" | "other";

export type SortMode = "relevance" | "importance" | "newest" | "name" | "expiry";

export type ViewMode = "list" | "grid" | "analytics";

export type NavFilter = "all" | "starred" | "expiring" | "sensitive" | DocumentCategory;

export type ThemeMode = "system" | "light" | "dark";

export interface DetectedEntity {
  type: "aadhaar" | "pan" | "passport" | "ssn" | "card" | "email" | "phone" | "amount";
  label: string;
  value: string;
  maskedValue: string;
}

export interface ImportanceFactor {
  label: string;
  points: number;
}

export interface ImportanceBreakdown {
  total: number;
  level: "High" | "Medium" | "Low";
  factors: ImportanceFactor[];
}

export interface DocumentRecord {
  id: string;
  hash: string;
  name: string;
  ext: string;
  kind: FileKind;
  size: number;
  modified: number;
  added: number;
  flat: string;
  summary: string;
  cat: DocumentCategory;
  catConfidence: number;
  catSignals: string[];
  score: number;
  tags: string[];
  starred: boolean;
  thumb: string;
  note: string;
  pages: number;
  ocrUsed: boolean;
  ocrConfidence?: number;
  dimensions?: { width: number; height: number };
  blob: Blob;
  path: string;
  fullPath?: string;
  expiry: number;
  sensitive: number;
  entities: DetectedEntity[];
  importance: number;
  importanceBreakdown: ImportanceBreakdown;
  hay: string;
  isDemo?: boolean;
}

export interface SearchFilters {
  type?: string;
  cat?: string;
  tag?: string;
  is?: string;
  expiring?: string;
}

export interface SearchMatch {
  doc: DocumentRecord;
  score: number;
  lexicalScore: number;
  semanticScore: number;
  fuzzyScore: number;
  matchedConcepts: string[];
  terms: string[];
}

export interface IngestionProgress {
  active: boolean;
  current: number;
  total: number;
  fileName: string;
  stage: string;
  percent: number;
}

export interface AppSettings {
  enableOcr: boolean;
  ocrLanguage: "eng";
  maskSensitiveByDefault: boolean;
  semanticExpansion: boolean;
  watchedFolders: string[];
}

export interface DesktopBridge {
  isDesktop: boolean;
  pickDirectory: () => Promise<{
    dirPath: string;
    files: Array<{
      name: string;
      fullPath: string;
      relativePath: string;
      size: number;
      lastModified: number;
      buffer: ArrayBuffer;
    }>;
  } | null>;
  scanDirectory: (dirPath: string) => Promise<{
    dirPath: string;
    files: Array<{
      name: string;
      fullPath: string;
      relativePath: string;
      size: number;
      lastModified: number;
      buffer: ArrayBuffer;
    }>;
  }>;
  revealInFolder: (filePath: string) => Promise<boolean>;
  openPath: (filePath: string) => Promise<string>;
  getPlatform: () => Promise<{ platform: string; arch: string; electron: string }>;
  onFocusSearch: (cb: () => void) => () => void;
}

declare global {
  interface Window {
    docfinderDesktop?: DesktopBridge;
  }
}
