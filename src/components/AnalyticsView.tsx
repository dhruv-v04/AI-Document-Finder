import React from "react";
import { Download, FileSpreadsheet } from "lucide-react";
import { daysUntilExpiry, getExpiryStatus } from "../core/ai/expiryParser";
import { CATEGORY_HUE, CATEGORY_LIST } from "../core/constants";
import { formatBytes } from "../core/formatters";
import { exportAuditCsv, exportIndexAsJson } from "../core/storage/vaultBackup";
import type { DocumentRecord } from "../types/document";

interface AnalyticsViewProps {
  docs: DocumentRecord[];
  onSelectDoc: (id: string) => void;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({ docs, onSelectDoc }) => {
  const totalBytes = docs.reduce((s, d) => s + d.size, 0);
  const highImportance = docs.filter((d) => d.importance >= 60).length;
  const totalSensitiveIds = docs.reduce((s, d) => s + d.sensitive, 0);
  const ocrDocs = docs.filter((d) => d.ocrUsed).length;

  const expiringDocs = docs
    .filter((d) => d.expiry > 0)
    .sort((a, b) => a.expiry - b.expiry);

  const catCounts = CATEGORY_LIST.map((cat) => ({
    cat,
    count: docs.filter((d) => d.cat === cat).length,
  })).sort((a, b) => b.count - a.count);

  const maxCatCount = Math.max(1, ...catCounts.map((c) => c.count));

  const kindGroups = ["pdf", "doc", "image", "text", "other"].map((k) => ({
    kind: k,
    count: docs.filter((d) => d.kind === k).length,
    bytes: docs.filter((d) => d.kind === k).reduce((s, d) => s + d.size, 0),
  }));

  return (
    <div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 10,
          marginBottom: 14,
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: 19 }}>Vault Insights &amp; Compliance Audit</h2>
          <p style={{ margin: "2px 0 0", fontSize: 13, color: "var(--muted)" }}>
            Real-time analytics across indexed documents, PII exposure, OCR coverage, and
            deadlines.
          </p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button
            type="button"
            className="df-btn sm"
            onClick={() => exportAuditCsv(docs)}
            disabled={!docs.length}
          >
            <FileSpreadsheet size={14} />
            Export Audit CSV
          </button>
          <button
            type="button"
            className="df-btn sm"
            onClick={() => exportIndexAsJson(docs)}
            disabled={!docs.length}
          >
            <Download size={14} />
            Export Index JSON
          </button>
        </div>
      </div>

      <div className="df-kpi-grid">
        <div className="df-kpi-card">
          <div className="df-kpi-label">Indexed Documents</div>
          <div className="df-kpi-value">{docs.length}</div>
          <div className="df-kpi-label">{formatBytes(totalBytes)} total size</div>
        </div>
        <div className="df-kpi-card">
          <div className="df-kpi-label">High Importance</div>
          <div className="df-kpi-value">{highImportance}</div>
          <div className="df-kpi-label">Score ≥ 60 / 100</div>
        </div>
        <div className="df-kpi-card">
          <div className="df-kpi-label">Sensitive IDs Flagged</div>
          <div className="df-kpi-value">{totalSensitiveIds}</div>
          <div className="df-kpi-label">Aadhaar, PAN, Passport, SSN, Cards</div>
        </div>
        <div className="df-kpi-card">
          <div className="df-kpi-label">OCR Processed</div>
          <div className="df-kpi-value">{ocrDocs}</div>
          <div className="df-kpi-label">Scanned PDFs &amp; Images</div>
        </div>
      </div>

      <div className="df-analytics-grid">
        <div className="df-panel-card">
          <h3>Category Distribution</h3>
          {catCounts.map(({ cat, count }) => (
            <div key={cat} className="df-bar-row">
              <span>{cat}</span>
              <div className="df-bar-track">
                <div
                  className="df-bar-fill"
                  style={
                    {
                      "--h": CATEGORY_HUE[cat],
                      width: `${(count / maxCatCount) * 100}%`,
                    } as React.CSSProperties
                  }
                />
              </div>
              <span style={{ textAlign: "right", color: "var(--muted)" }}>{count}</span>
            </div>
          ))}
        </div>

        <div className="df-panel-card">
          <h3>Format &amp; Storage Breakdown</h3>
          {kindGroups.map((g) => (
            <div
              key={g.kind}
              style={{
                display: "flex",
                justifyContent: "space-between",
                padding: "8px 0",
                borderBottom: "1px solid var(--line)",
                fontSize: 13.5,
              }}
            >
              <strong style={{ textTransform: "uppercase" }}>{g.kind}</strong>
              <span>
                {g.count} file{g.count === 1 ? "" : "s"} · {formatBytes(g.bytes)}
              </span>
            </div>
          ))}
        </div>

        <div className="df-panel-card" style={{ gridColumn: "1 / -1" }}>
          <h3>Upcoming Expiry &amp; Renewal Timeline</h3>
          {expiringDocs.length === 0 ? (
            <p style={{ color: "var(--muted)", margin: 0, fontSize: 13 }}>
              No documents with detected validity or renewal dates yet.
            </p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {expiringDocs.map((d) => {
                const exp = getExpiryStatus(d.expiry);
                const left = daysUntilExpiry(d.expiry) ?? 0;
                return (
                  <div
                    key={d.id}
                    onClick={() => onSelectDoc(d.id)}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "9px 12px",
                      borderRadius: 10,
                      border: "1px solid var(--line)",
                      cursor: "pointer",
                      background: "var(--surface-2)",
                    }}
                  >
                    <div>
                      <strong>{d.name}</strong>
                      <div style={{ fontSize: 12, color: "var(--muted)" }}>
                        {d.cat} · {new Date(d.expiry).toLocaleDateString()}
                      </div>
                    </div>
                    <span
                      className={
                        left < 0 ? "df-exp-bad" : left <= 60 ? "df-exp-soon" : ""
                      }
                    >
                      {exp.label}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
