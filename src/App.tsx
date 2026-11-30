import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertBanner } from "./components/AlertBanner";
import { AnalyticsView } from "./components/AnalyticsView";
import { CommandHelpModal } from "./components/CommandHelpModal";
import { DetailPanel } from "./components/DetailPanel";
import { DocumentList } from "./components/DocumentList";
import { FilterBar } from "./components/FilterBar";
import { Header } from "./components/Header";
import { SettingsModal } from "./components/SettingsModal";
import { Sidebar } from "./components/Sidebar";
import { useTheme } from "./hooks/useTheme";
import { type IngestItem, useVault } from "./hooks/useVault";
import type { FileKind, NavFilter, SortMode, ViewMode } from "./types/document";

async function collectDroppedFiles(dataTransfer: DataTransfer): Promise<File[]> {
  const entries = [...dataTransfer.items]
    .map((item) => item.webkitGetAsEntry?.())
    .filter((en): en is FileSystemEntry => Boolean(en));

  if (!entries.length) {
    return [...dataTransfer.files];
  }

  const collected: File[] = [];
  const walk = async (entry: FileSystemEntry): Promise<void> => {
    if (entry.isFile) {
      const file = await new Promise<File | null>((resolve) =>
        (entry as FileSystemFileEntry).file(resolve, () => resolve(null))
      );
      if (file) collected.push(file);
      return;
    }

    if (entry.isDirectory) {
      const reader = (entry as FileSystemDirectoryEntry).createReader();
      let batch: FileSystemEntry[];
      do {
        batch = await new Promise<FileSystemEntry[]>((resolve) =>
          reader.readEntries(resolve, () => resolve([]))
        );
        for (const child of batch) {
          await walk(child);
        }
      } while (batch.length > 0);
    }
  };

  for (const en of entries) {
    await walk(en);
  }
  return collected;
}

export const App: React.FC = () => {
  const { theme, cycleTheme } = useTheme();
  const [toastMsg, setToastMsg] = useState("");
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(""), 2800);
  }, []);

  const {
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
  } = useVault(showToast);

  const [query, setQuery] = useState("");
  const [navFilter, setNavFilter] = useState<NavFilter>("all");
  const [kindFilter, setKindFilter] = useState<"all" | FileKind>("all");
  const [sortMode, setSortMode] = useState<SortMode>("relevance");
  const [viewMode, setViewMode] = useState<ViewMode>("list");
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const isDesktop = Boolean(window.docfinderDesktop?.isDesktop);

  // Desktop global shortcut & keyboard navigation
  useEffect(() => {
    const unsubDesktop = window.docfinderDesktop?.onFocusSearch(() => {
      searchInputRef.current?.focus();
    });

    const onKeyDown = (e: KeyboardEvent) => {
      const target = document.activeElement?.tagName || "";
      const isTyping = /INPUT|SELECT|TEXTAREA/.test(target);
      if (e.key === "/" && !isTyping) {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === "Escape") {
        setSelectedDocId(null);
        setSettingsOpen(false);
        setHelpOpen(false);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      unsubDesktop?.();
    };
  }, []);

  // Drag & drop across entire window
  useEffect(() => {
    const onDragOver = (e: DragEvent) => {
      e.preventDefault();
      setIsDragOver(true);
    };
    const onDragLeave = (e: DragEvent) => {
      e.preventDefault();
      if (e.relatedTarget === null) setIsDragOver(false);
    };
    const onDrop = async (e: DragEvent) => {
      e.preventDefault();
      setIsDragOver(false);
      if (!e.dataTransfer) return;
      const files = await collectDroppedFiles(e.dataTransfer);
      if (files.length) ingestFileList(files);
    };

    window.addEventListener("dragover", onDragOver);
    window.addEventListener("dragleave", onDragLeave);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("dragleave", onDragLeave);
      window.removeEventListener("drop", onDrop);
    };
  }, [ingestFileList]);

  const handleAddFolder = async () => {
    if (window.docfinderDesktop?.isDesktop) {
      const picked = await window.docfinderDesktop.pickDirectory();
      if (!picked || !picked.files.length) return;
      const items: IngestItem[] = picked.files.map((f) => ({
        file: new File([f.buffer], f.name, { lastModified: f.lastModified }),
        relativePath: f.relativePath,
        fullPath: f.fullPath,
      }));
      await ingestItems(items);
      return;
    }
    folderInputRef.current?.click();
  };

  const matches = useMemo(
    () =>
      searchEngine.search(docs, {
        query,
        navFilter,
        kindFilter,
        sortMode,
        semanticExpansion: settings.semanticExpansion,
      }),
    [docs, kindFilter, navFilter, query, searchEngine, settings.semanticExpansion, sortMode]
  );

  const selectedDoc = useMemo(
    () => docs.find((d) => d.id === selectedDocId) || null,
    [docs, selectedDocId]
  );

  const highImportanceCount = useMemo(
    () => docs.filter((d) => d.importance >= 60).length,
    [docs]
  );
  const sensitiveCount = useMemo(
    () => docs.filter((d) => d.sensitive > 0).length,
    [docs]
  );

  const handleClearLibrary = () => {
    if (
      window.confirm(
        "Remove all indexed documents from Docfinder? Your original files on disk will not be touched."
      )
    ) {
      setSelectedDocId(null);
      clearLibrary();
    }
  };

  const handleDeleteDoc = (id: string) => {
    const target = docs.find((d) => d.id === id);
    if (
      target &&
      window.confirm(
        `Remove “${target.name}” from Docfinder index? Your original file will not be touched.`
      )
    ) {
      setSelectedDocId(null);
      removeDoc(id);
    }
  };

  return (
    <div>
      {progress.active && (
        <div className="df-progress-bar">
          <div className="df-progress-fill" style={{ width: `${progress.percent}%` }} />
        </div>
      )}

      <Header
        query={query}
        onQueryChange={(val) => {
          setQuery(val);
          if (viewMode === "analytics" && val.trim()) setViewMode("list");
        }}
        searchInputRef={searchInputRef}
        theme={theme}
        onCycleTheme={cycleTheme}
        onAddFiles={() => fileInputRef.current?.click()}
        onAddFolder={handleAddFolder}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenHelp={() => setHelpOpen(true)}
        onLoadDemo={loadDemoVault}
        isDesktop={isDesktop}
        hasDocs={docs.length > 0}
      />

      {/* Hidden inputs for Web / PWA file & folder selection */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        hidden
        onChange={(e) => {
          if (e.target.files?.length) ingestFileList(e.target.files);
          e.target.value = "";
        }}
      />
      <input
        ref={folderInputRef}
        type="file"
        // @ts-expect-error webkitdirectory is supported across Chromium/Firefox/Safari
        webkitdirectory=""
        hidden
        onChange={(e) => {
          if (e.target.files?.length) ingestFileList(e.target.files);
          e.target.value = "";
        }}
      />

      {progress.active && (
        <div className="df-ingest-banner">
          <div className="df-ingest-card">
            <span>
              <strong>
                Indexing {progress.current} of {progress.total}:
              </strong>{" "}
              {progress.fileName} — <em>{progress.stage}</em>
            </span>
            <span>{progress.percent}%</span>
          </div>
        </div>
      )}

      <main className="df-main">
        <Sidebar
          docs={docs}
          navFilter={navFilter}
          viewMode={viewMode}
          onSelectNav={(nav) => {
            setNavFilter(nav);
            if (viewMode === "analytics") setViewMode("list");
          }}
          onSelectAnalytics={() => setViewMode("analytics")}
          onClearLibrary={handleClearLibrary}
          onLoadDemo={loadDemoVault}
        />

        <section>
          {viewMode === "analytics" ? (
            <AnalyticsView
              docs={docs}
              onSelectDoc={(id) => setSelectedDocId(id)}
            />
          ) : (
            <>
              <FilterBar
                kindFilter={kindFilter}
                onKindChange={setKindFilter}
                sortMode={sortMode}
                onSortChange={setSortMode}
                viewMode={viewMode}
                onViewChange={setViewMode}
              />

              <AlertBanner
                docs={docs}
                onQuickQuery={(q) => {
                  setQuery(q);
                  setNavFilter("all");
                  setKindFilter("all");
                }}
              />

              {docs.length > 0 && (
                <div className="df-stats-line" aria-live="polite">
                  <span>
                    Showing {matches.length} of {docs.length} documents ·{" "}
                    {highImportanceCount} high importance · {sensitiveCount} with PII IDs
                  </span>
                  {(query || navFilter !== "all" || kindFilter !== "all") && (
                    <button
                      type="button"
                      className="df-btn sm"
                      onClick={() => {
                        setQuery("");
                        setNavFilter("all");
                        setKindFilter("all");
                      }}
                    >
                      Clear filters
                    </button>
                  )}
                </div>
              )}

              {loading ? (
                <div className="df-dropzone">
                  <p>Loading local document vault…</p>
                </div>
              ) : (
                <DocumentList
                  totalDocs={docs.length}
                  matches={matches}
                  viewMode={viewMode}
                  selectedId={selectedDocId}
                  maskSensitive={settings.maskSensitiveByDefault}
                  isDragOver={isDragOver}
                  onSelectDoc={(id) => setSelectedDocId(id)}
                  onToggleStar={toggleStar}
                  onAddFiles={() => fileInputRef.current?.click()}
                  onLoadDemo={loadDemoVault}
                  onClearFilters={() => {
                    setQuery("");
                    setNavFilter("all");
                    setKindFilter("all");
                  }}
                />
              )}
            </>
          )}
        </section>
      </main>

      <DetailPanel
        doc={selectedDoc}
        maskSensitiveDefault={settings.maskSensitiveByDefault}
        onClose={() => setSelectedDocId(null)}
        onToggleStar={toggleStar}
        onCategoryChange={updateCategory}
        onAddTag={addTag}
        onRemoveTag={removeTag}
        onDelete={handleDeleteDoc}
      />

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onUpdateSettings={updateSettings}
        docs={docs}
      />

      <CommandHelpModal
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        onInsertQuery={(q) => {
          setQuery(q);
          setViewMode("list");
        }}
      />

      {toastMsg && <div className="df-toast">{toastMsg}</div>}
    </div>
  );
};

export default App;
