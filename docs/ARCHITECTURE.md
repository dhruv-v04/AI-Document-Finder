# System Architecture

Docfinder uses a **local-first modular architecture** that shares a single TypeScript core across Web/PWA, Electron Desktop, and Capacitor Mobile shells.

## High-Level Data Flow

```mermaid
flowchart LR
  Input["File / Folder / Drop / Electron IPC"] --> Finger["SHA-256 Deduplication"]
  Finger --> Router["Format Extractor Router"]
  Router -->|PDF| Pdf["PDF.js + Scanned OCR Fallback"]
  Router -->|Image| Img["Canvas Thumbnail + Tesseract OCR"]
  Router -->|Office| Off["Mammoth DOCX / JSZip XLSX+PPTX / RTF"]
  Router -->|Text| Txt["TXT / CSV / JSON / HTML / MD"]
  Pdf & Img & Off & Txt --> NLP["AI Enrichment Pipeline"]
  NLP --> Cls["Domain Classifier & Importance Breakdown"]
  NLP --> Ent["PII & Entity Detector (Luhn + Regex)"]
  NLP --> Exp["Expiry & Renewal Date Parser"]
  NLP --> Sum["Extractive Summarizer"]
  Cls & Ent & Exp & Sum --> Store["IndexedDB Vault + Hybrid BM25/Semantic Index"]
```

## Cross-Platform Strategy

1. **Shared Core (`src/core/`)**: Pure TypeScript modules with zero UI framework coupling, verified independently via Vitest.
2. **Web & PWA (`vite.config.ts`, `public/manifest.webmanifest`)**: Runs everywhere with zero installation and offline IndexedDB persistence.
3. **Desktop (`electron/main.cjs`, `electron/preload.cjs`)**: Adds native OS directory traversal, `shell.showItemInFolder`, and global `Ctrl+Shift+D` hotkey via context-isolated IPC.
4. **Mobile (`capacitor.config.ts`)**: Wraps the `dist/` web bundle for Android and iOS deployment.
