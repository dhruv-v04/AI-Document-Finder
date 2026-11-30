import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { classifyDocument, computeImportance } from "../core/ai/classifier";
import { detectEntities } from "../core/ai/entityDetector";
import { findExpiryTimestamp } from "../core/ai/expiryParser";
import { HybridSearchEngine } from "../core/ai/semanticSearch";
import { summarizeDocument } from "../core/ai/summarizer";
import { generateDemoFiles } from "../core/demo/sampleVault";
import {
  extractDocumentContent,
  fingerprintBlob,
  kindOfExtension,
} from "../core/extractors";
import {
  clearVaultStore,
  deleteDocument,
  loadAllDocuments,
  loadSettings,
  saveDocument,
  saveSettings,
} from "../core/storage/indexedDb";
import type {
  AppSettings,
  DocumentCategory,
  DocumentRecord,
  IngestionProgress,
} from "../types/document";

export interface IngestItem {
  file: File;
  relativePath?: string;
  fullPath?: string;
  fallbackText?: string;
  isDemo?: boolean;
}

function buildHaystack(doc: {
  name: string;
  path: string;
  cat: DocumentCategory;
  tags: string[];
  flat: string;
}): string {
  return [doc.name, doc.path, doc.cat, doc.tags.join(" "), doc.flat]
    .join(" ")
    .toLowerCase();
}

function reindexRecord(doc: DocumentRecord): DocumentRecord {
  const importanceBreakdown = computeImportance({
    score: doc.score,
    sensitive: doc.sensitive,
    cat: doc.cat,
    expiry: doc.expiry,
    starred: doc.starred,
  });
  return {
    ...doc,
    importance: importanceBreakdown.total,
    importanceBreakdown,
    hay: buildHaystack(doc),
  };
}

export function useVault(onToast: (msg: string) => void) {
  const [docs, setDocs] = useState<DocumentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [progress, setProgress] = useState<IngestionProgress>({
    active: false,
    current: 0,
    total: 0,
    fileName: "",
    stage: "",
    percent: 0,
  });

  const searchEngineRef = useRef(new HybridSearchEngine());

  useEffect(() => {
    let mounted = true;
    loadAllDocuments().then((loaded) => {
      if (!mounted) return;
      const hydrated = loaded.map(reindexRecord);
      searchEngineRef.current.buildIndex(hydrated);
      setDocs(hydrated);
      setLoading(false);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const syncDocs = useCallback((updater: (prev: DocumentRecord[]) => DocumentRecord[]) => {
    setDocs((prev) => {
      const next = updater(prev);
      searchEngineRef.current.buildIndex(next);
      return next;
    });
  }, []);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });
  }, []);

  const ingestItems = useCallback(
    async (items: IngestItem[]) => {
      const valid = items.filter(
        (item) =>
          item.file.size > 0 &&
          item.file.size < 80_000_000 &&
          !item.file.name.startsWith(".")
      );
      if (!valid.length) {
        onToast("No supported files found to index.");
        return;
      }

      let added = 0;
      let dupes = 0;
      let failed = 0;
      const existingHashes = new Set(docs.map((d) => d.hash));
      const newRecords: DocumentRecord[] = [];

      for (let i = 0; i < valid.length; i++) {
        const { file, relativePath, fullPath, fallbackText, isDemo } = valid[i];
        setProgress({
          active: true,
          current: i + 1,
          total: valid.length,
          fileName: file.name,
          stage: "Fingerprinting",
          percent: Math.round(((i + 0.1) / valid.length) * 100),
        });

        const ext = (file.name.split(".").pop() || "").toLowerCase();
        const kind = kindOfExtension(ext);
        const hash = await fingerprintBlob(file, `${file.name}:${file.size}`);

        if (existingHashes.has(hash)) {
          dupes++;
          continue;
        }
        existingHashes.add(hash);

        let extractedText = "";
        let thumb = "";
        let pages = 0;
        let ocrUsed = false;
        let ocrConfidence: number | undefined;
        let dimensions: { width: number; height: number } | undefined;
        let note = "";

        try {
          const res = await extractDocumentContent(file, ext, kind, {
            enableOcr: settings.enableOcr,
            onStage: (stage) => {
              setProgress((p) => ({
                ...p,
                stage,
                percent: Math.round(((i + 0.55) / valid.length) * 100),
              }));
            },
          });
          extractedText = res.text || "";
          thumb = res.thumb || "";
          pages = res.pages || 0;
          ocrUsed = res.ocrUsed;
          ocrConfidence = res.ocrConfidence;
          dimensions = res.dimensions;
          note = res.note || "";
        } catch {
          failed++;
          note = "Couldn’t read this file (it may be damaged or password-protected).";
        }

        if (!extractedText.trim() && fallbackText) {
          extractedText = fallbackText;
          ocrUsed = true;
          ocrConfidence = 94;
          note = "Indexed using offline OCR fallback text for demo reliability.";
        }

        const clipped = extractedText.slice(0, 120_000);
        const flat = clipped.replace(/\s+/g, " ").trim();
        const classification = classifyDocument(file.name, flat);
        const { entities, sensitiveCount } = detectEntities(flat);
        const expiry = findExpiryTimestamp(flat);
        const summary = summarizeDocument(flat, classification.cat, note);

        const baseRecord: DocumentRecord = {
          id:
            typeof crypto !== "undefined" && crypto.randomUUID
              ? crypto.randomUUID()
              : `${Date.now()}-${i}-${Math.random().toString(36).slice(2, 7)}`,
          hash,
          name: file.name,
          ext,
          kind,
          size: file.size,
          modified: file.lastModified || Date.now(),
          added: Date.now(),
          flat,
          summary,
          cat: classification.cat,
          catConfidence: classification.confidence,
          catSignals: classification.signals,
          score: classification.score,
          tags: isDemo ? ["demo"] : [],
          starred: classification.cat === "Identity" || sensitiveCount > 0,
          thumb,
          note,
          pages,
          ocrUsed,
          ocrConfidence,
          dimensions,
          blob: file,
          path:
            relativePath ||
            (file as File & { webkitRelativePath?: string }).webkitRelativePath ||
            "",
          fullPath,
          expiry,
          sensitive: sensitiveCount,
          entities,
          importance: 0,
          importanceBreakdown: { total: 0, level: "Low", factors: [] },
          hay: "",
          isDemo,
        };

        const indexed = reindexRecord(baseRecord);
        newRecords.push(indexed);
        await saveDocument(indexed);
        added++;

        // Stream incremental UI updates
        syncDocs((prev) => [...prev, indexed]);
      }

      setProgress({
        active: false,
        current: 0,
        total: 0,
        fileName: "",
        stage: "",
        percent: 0,
      });

      const summaryParts = [
        added ? `${added} indexed` : "",
        dupes ? `${dupes} duplicate${dupes > 1 ? "s" : ""} skipped` : "",
        failed ? `${failed} unreadable` : "",
      ].filter(Boolean);
      onToast(summaryParts.join(" · ") || "No new documents added");
    },
    [docs, onToast, settings.enableOcr, syncDocs]
  );

  const ingestFileList = useCallback(
    async (files: FileList | File[]) => {
      const items: IngestItem[] = [...files].map((file) => ({ file }));
      await ingestItems(items);
    },
    [ingestItems]
  );

  const loadDemoVault = useCallback(async () => {
    const demoSpecs = await generateDemoFiles();
    await ingestItems(
      demoSpecs.map((spec) => ({
        file: spec.file,
        fallbackText: spec.fallbackText,
        isDemo: true,
      }))
    );
  }, [ingestItems]);

  const toggleStar = useCallback(
    async (id: string) => {
      let updated: DocumentRecord | undefined;
      syncDocs((prev) =>
        prev.map((d) => {
          if (d.id !== id) return d;
          updated = reindexRecord({ ...d, starred: !d.starred });
          return updated;
        })
      );
      if (updated) await saveDocument(updated);
    },
    [syncDocs]
  );

  const updateCategory = useCallback(
    async (id: string, cat: DocumentCategory) => {
      let updated: DocumentRecord | undefined;
      syncDocs((prev) =>
        prev.map((d) => {
          if (d.id !== id) return d;
          updated = reindexRecord({ ...d, cat, catConfidence: 1 });
          return updated;
        })
      );
      if (updated) await saveDocument(updated);
    },
    [syncDocs]
  );

  const addTag = useCallback(
    async (id: string, rawTag: string) => {
      const clean = rawTag.trim().toLowerCase();
      if (!clean) return;
      let updated: DocumentRecord | undefined;
      syncDocs((prev) =>
        prev.map((d) => {
          if (d.id !== id || d.tags.includes(clean)) return d;
          updated = reindexRecord({ ...d, tags: [...d.tags, clean] });
          return updated;
        })
      );
      if (updated) await saveDocument(updated);
    },
    [syncDocs]
  );

  const removeTag = useCallback(
    async (id: string, tagToRemove: string) => {
      let updated: DocumentRecord | undefined;
      syncDocs((prev) =>
        prev.map((d) => {
          if (d.id !== id) return d;
          updated = reindexRecord({
            ...d,
            tags: d.tags.filter((t) => t !== tagToRemove),
          });
          return updated;
        })
      );
      if (updated) await saveDocument(updated);
    },
    [syncDocs]
  );

  const removeDoc = useCallback(
    async (id: string) => {
      syncDocs((prev) => prev.filter((d) => d.id !== id));
      await deleteDocument(id);
      onToast("Removed from Docfinder index");
    },
    [onToast, syncDocs]
  );

  const clearLibrary = useCallback(async () => {
    syncDocs(() => []);
    await clearVaultStore();
    onToast("Library cleared");
  }, [onToast, syncDocs]);

  const searchEngine = useMemo(() => searchEngineRef.current, []);

  return {
    docs,
    loading,
    settings,
    progress,
    searchEngine,
    updateSettings,
    ingestItems,
    ingestFileList,
    loadDemoVault,
    toggleStar,
    updateCategory,
    addTag,
    removeTag,
    removeDoc,
    clearLibrary,
  };
}
