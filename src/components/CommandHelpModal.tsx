import React from "react";
import { X } from "lucide-react";

interface CommandHelpModalProps {
  open: boolean;
  onClose: () => void;
  onInsertQuery: (q: string) => void;
}

const EXAMPLES = [
  { query: "type:pdf", desc: "Filter by extension or kind (pdf, image, doc, text)" },
  { query: "cat:tax", desc: "Filter by AI category (identity, finance, tax, medical, …)" },
  { query: "expiring:soon", desc: "Documents expiring within 60 days" },
  { query: "is:expired", desc: "Expired documents past their validity date" },
  { query: "is:sensitive", desc: "Documents containing Aadhaar, PAN, Passport, or cards" },
  { query: "is:ocr", desc: "Images or scanned PDFs processed via OCR" },
  { query: "salary", desc: "Semantic AI search (matches payslip, form 16, payroll)" },
  { query: "doctor", desc: "Semantic AI search (matches prescription, diagnosis, clinic)" },
];

export const CommandHelpModal: React.FC<CommandHelpModalProps> = ({
  open,
  onClose,
  onInsertQuery,
}) => {
  if (!open) return null;

  return (
    <div className="df-modal-backdrop" onClick={onClose}>
      <div
        className="df-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Search syntax and shortcuts"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="df-modal-head">
          <h2>Smart Search Syntax &amp; Shortcuts</h2>
          <button type="button" className="df-icon-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <p style={{ fontSize: 13.5, color: "var(--muted)", marginTop: 0 }}>
          Click any example query below to test it immediately:
        </p>

        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {EXAMPLES.map((item) => (
            <button
              key={item.query}
              type="button"
              onClick={() => {
                onInsertQuery(item.query);
                onClose();
              }}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 12,
                textAlign: "left",
                padding: "9px 12px",
                borderRadius: 10,
                border: "1px solid var(--line)",
                background: "var(--surface-2)",
                cursor: "pointer",
              }}
            >
              <code>{item.query}</code>
              <span style={{ fontSize: 12.5, color: "var(--muted)" }}>{item.desc}</span>
            </button>
          ))}
        </div>

        <div style={{ marginTop: 16, fontSize: 12.5, color: "var(--muted)" }}>
          <strong>Keyboard shortcuts:</strong> <code>/</code> Focus search ·{" "}
          <code>Esc</code> Close panel/modal · <code>Ctrl+Shift+D</code> Focus Desktop
          window
        </div>
      </div>
    </div>
  );
};
