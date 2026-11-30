import React from "react";
import { Download, FileSpreadsheet, X } from "lucide-react";
import { exportAuditCsv, exportIndexAsJson } from "../core/storage/vaultBackup";
import type { AppSettings, DocumentRecord } from "../types/document";

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  docs: DocumentRecord[];
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  onClose,
  settings,
  onUpdateSettings,
  docs,
}) => {
  if (!open) return null;

  const isDesktop = Boolean(window.docfinderDesktop?.isDesktop);

  return (
    <div className="df-modal-backdrop" onClick={onClose}>
      <div
        className="df-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Docfinder Settings"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="df-modal-head">
          <h2>Vault Settings &amp; Export</h2>
          <button type="button" className="df-icon-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="df-setting-row">
          <div>
            <strong>Local OCR Engine (Tesseract)</strong>
            <div style={{ fontSize: 12.5, color: "var(--muted)" }}>
              Extract text from PNG/JPG images and scanned PDFs automatically.
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.enableOcr}
            onChange={(e) => onUpdateSettings({ enableOcr: e.target.checked })}
          />
        </div>

        <div className="df-setting-row">
          <div>
            <strong>AI Semantic Query Expansion</strong>
            <div style={{ fontSize: 12.5, color: "var(--muted)" }}>
              Expand natural searches (e.g., &ldquo;salary&rdquo; → payslip, form 16) +
              fuzzy typo tolerance.
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.semanticExpansion}
            onChange={(e) => onUpdateSettings({ semanticExpansion: e.target.checked })}
          />
        </div>

        <div className="df-setting-row">
          <div>
            <strong>Mask Sensitive PII by Default</strong>
            <div style={{ fontSize: 12.5, color: "var(--muted)" }}>
              Redact Aadhaar, PAN, Passport, SSN, and payment cards in previews.
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.maskSensitiveByDefault}
            onChange={(e) =>
              onUpdateSettings({ maskSensitiveByDefault: e.target.checked })
            }
          />
        </div>

        <div className="df-setting-row" style={{ borderBottom: 0 }}>
          <div>
            <strong>Runtime Platform</strong>
            <div style={{ fontSize: 12.5, color: "var(--muted)" }}>
              {isDesktop
                ? "Electron Desktop Shell (Native Folder Indexing & Explorer Integration)"
                : "Cross-Platform Web / PWA Vault (IndexedDB Local Persistence)"}
            </div>
          </div>
        </div>

        <div style={{ display: "flex", gap: 10, marginTop: 14, flexWrap: "wrap" }}>
          <button
            type="button"
            className="df-btn"
            onClick={() => exportIndexAsJson(docs)}
            disabled={!docs.length}
          >
            <Download size={15} />
            Export Index JSON
          </button>
          <button
            type="button"
            className="df-btn"
            onClick={() => exportAuditCsv(docs)}
            disabled={!docs.length}
          >
            <FileSpreadsheet size={15} />
            Export Audit CSV
          </button>
        </div>
      </div>
    </div>
  );
};
