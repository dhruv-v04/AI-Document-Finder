import React, { useEffect, useState } from "react";
import {
  ExternalLink,
  Eye,
  EyeOff,
  FolderOpen,
  ShieldAlert,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { maskSensitiveText } from "../core/ai/entityDetector";
import { getExpiryStatus } from "../core/ai/expiryParser";
import { CATEGORY_HUE, CATEGORY_LIST } from "../core/constants";
import { formatBytes } from "../core/formatters";
import type { DocumentCategory, DocumentRecord } from "../types/document";

interface DetailPanelProps {
  doc: DocumentRecord | null;
  maskSensitiveDefault: boolean;
  onClose: () => void;
  onToggleStar: (id: string) => void;
  onCategoryChange: (id: string, cat: DocumentCategory) => void;
  onAddTag: (id: string, tag: string) => void;
  onRemoveTag: (id: string, tag: string) => void;
  onDelete: (id: string) => void;
}

export const DetailPanel: React.FC<DetailPanelProps> = ({
  doc,
  maskSensitiveDefault,
  onClose,
  onToggleStar,
  onCategoryChange,
  onAddTag,
  onRemoveTag,
  onDelete,
}) => {
  const [tagDraft, setTagDraft] = useState("");
  const [revealSensitive, setRevealSensitive] = useState(!maskSensitiveDefault);
  const [blobUrl, setBlobUrl] = useState("");

  useEffect(() => {
    setRevealSensitive(!maskSensitiveDefault);
  }, [doc?.id, maskSensitiveDefault]);

  useEffect(() => {
    if (!doc?.blob) {
      setBlobUrl("");
      return;
    }
    const url = URL.createObjectURL(doc.blob);
    setBlobUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [doc]);

  if (!doc) return null;

  const exp = getExpiryStatus(doc.expiry);
  const previewText = revealSensitive ? doc.flat : maskSensitiveText(doc.flat);
  const isDesktop = Boolean(window.docfinderDesktop?.isDesktop);

  return (
    <aside className="df-panel" aria-label="Document inspector">
      <div className="df-panel-header">
        <span
          className="df-pill"
          style={{ "--h": CATEGORY_HUE[doc.cat] } as React.CSSProperties}
        >
          {doc.cat} · {Math.round(doc.catConfidence * 100)}% confidence
        </span>
        <button
          type="button"
          className="df-icon-btn"
          onClick={onClose}
          aria-label="Close panel"
        >
          <X size={18} />
        </button>
      </div>

      {doc.thumb && <img className="df-panel-preview" src={doc.thumb} alt={doc.name} />}

      <h2>{doc.name}</h2>

      {doc.note && (
        <div
          style={{
            background: "var(--warn-soft)",
            padding: "8px 10px",
            borderRadius: 8,
            fontSize: 12.5,
            marginBottom: 8,
          }}
        >
          {doc.note}
        </div>
      )}

      {doc.sensitive > 0 && (
        <div
          style={{
            background: "var(--danger-soft)",
            padding: "8px 10px",
            borderRadius: 8,
            fontSize: 12.5,
            display: "flex",
            alignItems: "center",
            gap: 8,
            marginBottom: 8,
          }}
        >
          <ShieldAlert size={16} />
          <span>
            Contains {doc.sensitive} sensitive ID number{doc.sensitive > 1 ? "s" : ""}.
            Handle carefully before sharing.
          </span>
        </div>
      )}

      {/* AI Executive Summary */}
      <div className="df-section-box">
        <h4>AI Summary</h4>
        <p style={{ margin: 0, fontSize: 13 }}>{doc.summary}</p>
      </div>

      {/* Explainable Importance Score */}
      <div className="df-section-box">
        <h4>
          <span>Importance Score</span>
          <span>
            {doc.importanceBreakdown.level} ({doc.importance}/100)
          </span>
        </h4>
        <div className="df-meter">
          <div className="df-meter-fill" style={{ width: `${doc.importance}%` }} />
        </div>
        {doc.importanceBreakdown.factors.length > 0 ? (
          doc.importanceBreakdown.factors.map((f, i) => (
            <div key={i} className="df-factor-row">
              <span>{f.label}</span>
              <strong>+{f.points}</strong>
            </div>
          ))
        ) : (
          <div style={{ fontSize: 12.5, color: "var(--muted)" }}>
            Low-priority general file.
          </div>
        )}
      </div>

      {/* Metadata */}
      <dl className="df-dl">
        <dt>Format</dt>
        <dd>
          {doc.ext.toUpperCase()} · {formatBytes(doc.size)}
          {doc.pages ? ` · ${doc.pages} pages` : ""}
          {doc.dimensions ? ` · ${doc.dimensions.width}×${doc.dimensions.height}px` : ""}
        </dd>
        <dt>Modified</dt>
        <dd>{new Date(doc.modified).toLocaleString()}</dd>
        {exp.status !== "none" && (
          <>
            <dt>Validity</dt>
            <dd>{exp.label}</dd>
          </>
        )}
        {(doc.fullPath || doc.path) && (
          <>
            <dt>Location</dt>
            <dd>{doc.fullPath || doc.path}</dd>
          </>
        )}
      </dl>

      {/* Detected Entities */}
      {doc.entities.length > 0 && (
        <div className="df-section-box">
          <h4>
            <span>Detected Entities ({doc.entities.length})</span>
            <button
              type="button"
              className="df-icon-btn"
              onClick={() => setRevealSensitive((v) => !v)}
              title={revealSensitive ? "Mask PII values" : "Reveal PII values"}
            >
              {revealSensitive ? <EyeOff size={14} /> : <Eye size={14} />}
            </button>
          </h4>
          <div className="df-entity-list">
            {doc.entities.map((ent, idx) => (
              <div key={idx} className="df-entity-row">
                <span style={{ color: "var(--muted)" }}>{ent.label}</span>
                <code>{revealSensitive ? ent.value : ent.maskedValue}</code>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Category & Tags */}
      <div className="df-section-box">
        <h4>Classification &amp; Tags</h4>
        <select
          className="df-select"
          style={{ width: "100%", marginBottom: 10 }}
          value={doc.cat}
          onChange={(e) => onCategoryChange(doc.id, e.target.value as DocumentCategory)}
        >
          {CATEGORY_LIST.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <div className="df-tags">
          {doc.tags.map((t) => (
            <span key={t} className="df-tag-chip">
              #{t}
              <button
                type="button"
                aria-label={`Remove tag ${t}`}
                onClick={() => onRemoveTag(doc.id, t)}
              >
                ×
              </button>
            </span>
          ))}
        </div>

        <input
          style={{
            width: "100%",
            padding: "7px 10px",
            borderRadius: 8,
            border: "1px solid var(--line)",
            background: "var(--bg)",
          }}
          placeholder="Add tag and press Enter…"
          value={tagDraft}
          onChange={(e) => setTagDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && tagDraft.trim()) {
              onAddTag(doc.id, tagDraft);
              setTagDraft("");
            }
          }}
        />
      </div>

      {/* Extracted Text Preview */}
      {doc.flat && (
        <div className="df-section-box">
          <h4>
            <span>Extracted Text {doc.ocrUsed ? "(OCR)" : ""}</span>
            <button
              type="button"
              className="df-icon-btn"
              onClick={() => setRevealSensitive((v) => !v)}
            >
              {revealSensitive ? <EyeOff size={14} /> : <Eye size={14} />}
            </button>
          </h4>
          <pre className="df-pre">{previewText.slice(0, 1500)}</pre>
        </div>
      )}

      {/* Actions */}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 16 }}>
        <button type="button" className="df-btn" onClick={() => onToggleStar(doc.id)}>
          <Star size={15} fill={doc.starred ? "currentColor" : "none"} />
          {doc.starred ? "Unstar" : "Star"}
        </button>

        {blobUrl && (
          <a className="df-btn" href={blobUrl} target="_blank" rel="noopener noreferrer">
            <ExternalLink size={15} />
            Open file
          </a>
        )}

        {isDesktop && doc.fullPath && (
          <button
            type="button"
            className="df-btn"
            onClick={() => window.docfinderDesktop?.revealInFolder(doc.fullPath!)}
          >
            <FolderOpen size={15} />
            Show in folder
          </button>
        )}

        <button
          type="button"
          className="df-btn danger"
          onClick={() => onDelete(doc.id)}
        >
          <Trash2 size={15} />
          Remove
        </button>
      </div>
    </aside>
  );
};
