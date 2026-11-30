import React from "react";
import { FilePlus, FolderUp, Lock, Sparkles, Star } from "lucide-react";
import { maskSensitiveText } from "../core/ai/entityDetector";
import { getExpiryStatus } from "../core/ai/expiryParser";
import { CATEGORY_HUE } from "../core/constants";
import { escapeRegex, formatBytes, formatShortDate } from "../core/formatters";
import type { SearchMatch, ViewMode } from "../types/document";

interface DocumentListProps {
  totalDocs: number;
  matches: SearchMatch[];
  viewMode: ViewMode;
  selectedId: string | null;
  maskSensitive: boolean;
  isDragOver: boolean;
  onSelectDoc: (id: string) => void;
  onToggleStar: (id: string) => void;
  onAddFiles: () => void;
  onLoadDemo: () => void;
  onClearFilters: () => void;
}

function renderHighlightedText(text: string, terms: string[]): React.ReactNode {
  if (!terms.length) return text;
  const pattern = new RegExp(`(${terms.map(escapeRegex).join("|")})`, "gi");
  const parts = text.split(pattern);
  return parts.map((part, idx) =>
    terms.some((t) => part.toLowerCase() === t.toLowerCase()) ? (
      <mark key={idx}>{part}</mark>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    )
  );
}

function buildSnippet(
  flat: string,
  note: string,
  terms: string[],
  maskSensitive: boolean
): string {
  if (!flat) return note || "No readable text extracted";
  const lower = flat.toLowerCase();
  let start = 0;
  for (const t of terms) {
    const idx = lower.indexOf(t);
    if (idx > -1) {
      start = Math.max(0, idx - 48);
      break;
    }
  }
  const rawSlice = flat.slice(start, start + 185);
  const safeSlice = maskSensitive ? maskSensitiveText(rawSlice) : rawSlice;
  return `${start > 0 ? "… " : ""}${safeSlice}${flat.length > start + 185 ? " …" : ""}`;
}

export const DocumentList: React.FC<DocumentListProps> = ({
  totalDocs,
  matches,
  viewMode,
  selectedId,
  maskSensitive,
  isDragOver,
  onSelectDoc,
  onToggleStar,
  onAddFiles,
  onLoadDemo,
  onClearFilters,
}) => {
  if (totalDocs === 0) {
    return (
      <div className={`df-dropzone ${isDragOver ? "over" : ""}`}>
        <FolderUp size={38} strokeWidth={1.6} />
        <h2>Drop your documents or folders here</h2>
        <p style={{ maxWidth: 520, margin: "0 auto" }}>
          Supports PDF (including scanned PDFs via OCR), Images (PNG/JPG/WEBP), Word
          (DOCX/DOC/RTF), Excel/PowerPoint, and text/data files. Everything stays local on
          your device.
        </p>
        <div className="df-dropzone-actions">
          <button type="button" className="df-btn primary" onClick={onLoadDemo}>
            <Sparkles size={16} />
            Load 9-Document Demo Vault
          </button>
          <button type="button" className="df-btn" onClick={onAddFiles}>
            <FilePlus size={16} />
            Choose Files
          </button>
        </div>
      </div>
    );
  }

  if (matches.length === 0) {
    return (
      <div className={`df-dropzone ${isDragOver ? "over" : ""}`}>
        <h2>No matching documents</h2>
        <p>Try fewer keywords, natural concepts (e.g. &ldquo;salary&rdquo;, &ldquo;doctor&rdquo;), or reset your filters.</p>
        <div className="df-dropzone-actions">
          <button type="button" className="df-btn" onClick={onClearFilters}>
            Reset filters
          </button>
        </div>
      </div>
    );
  }

  const containerClass = viewMode === "grid" ? "df-cards-grid" : "df-cards-list";

  return (
    <div className={containerClass}>
      {matches.map((match) => {
        const { doc, terms, matchedConcepts } = match;
        const exp = getExpiryStatus(doc.expiry);
        const snippetText = buildSnippet(doc.flat, doc.note, terms, maskSensitive);

        return (
          <article
            key={doc.id}
            className={`df-card ${selectedId === doc.id ? "selected" : ""}`}
            tabIndex={0}
            onClick={() => onSelectDoc(doc.id)}
            onKeyDown={(e) => {
              if (e.key === "Enter") onSelectDoc(doc.id);
            }}
          >
            <div className="df-thumb">
              {doc.thumb ? <img src={doc.thumb} alt="" /> : doc.ext || "FILE"}
            </div>

            <div className="df-card-body">
              <div className="df-card-top">
                <h3 className="df-card-title" title={doc.name}>
                  {renderHighlightedText(doc.name, terms)}
                </h3>
                <button
                  type="button"
                  className={`df-star-btn ${doc.starred ? "starred" : ""}`}
                  title={doc.starred ? "Unstar document" : "Star document"}
                  aria-label={doc.starred ? "Unstar document" : "Star document"}
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleStar(doc.id);
                  }}
                >
                  <Star size={16} fill={doc.starred ? "currentColor" : "none"} />
                </button>
              </div>

              <div className="df-meta-row">
                <span
                  className="df-pill"
                  style={{ "--h": CATEGORY_HUE[doc.cat] } as React.CSSProperties}
                >
                  {doc.cat}
                </span>

                <span className={`df-imp-${doc.importanceBreakdown.level}`}>
                  {doc.importanceBreakdown.level} ({doc.importance})
                </span>

                <span>{formatBytes(doc.size)}</span>
                <span>{formatShortDate(doc.modified)}</span>

                {doc.ocrUsed && <span className="df-badge-ocr">OCR</span>}

                {doc.sensitive > 0 && (
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 3 }}>
                    <Lock size={12} /> {doc.sensitive} ID{doc.sensitive > 1 ? "s" : ""}
                  </span>
                )}

                {exp.status !== "none" && (
                  <span
                    className={
                      exp.status === "expired"
                        ? "df-exp-bad"
                        : exp.status === "soon"
                        ? "df-exp-soon"
                        : ""
                    }
                  >
                    {exp.label}
                  </span>
                )}

                {matchedConcepts.length > 0 && (
                  <span className="df-badge-semantic">
                    AI concept: {matchedConcepts[0]}
                  </span>
                )}
              </div>

              <p className="df-snippet">
                {doc.flat ? (
                  renderHighlightedText(snippetText, terms)
                ) : (
                  <em>{snippetText}</em>
                )}
              </p>
            </div>
          </article>
        );
      })}
    </div>
  );
};
