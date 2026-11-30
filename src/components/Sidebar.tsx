import React from "react";
import {
  BarChart3,
  Clock,
  FileStack,
  ShieldAlert,
  Sparkles,
  Star,
  Trash2,
} from "lucide-react";
import { daysUntilExpiry } from "../core/ai/expiryParser";
import { CATEGORY_HUE, CATEGORY_LIST } from "../core/constants";
import type { DocumentRecord, NavFilter, ViewMode } from "../types/document";

interface SidebarProps {
  docs: DocumentRecord[];
  navFilter: NavFilter;
  viewMode: ViewMode;
  onSelectNav: (nav: NavFilter) => void;
  onSelectAnalytics: () => void;
  onClearLibrary: () => void;
  onLoadDemo: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  docs,
  navFilter,
  viewMode,
  onSelectNav,
  onSelectAnalytics,
  onClearLibrary,
  onLoadDemo,
}) => {
  const starredCount = docs.filter((d) => d.starred).length;
  const expiringCount = docs.filter((d) => {
    const left = daysUntilExpiry(d.expiry);
    return left !== null && left <= 60;
  }).length;
  const sensitiveCount = docs.filter((d) => d.sensitive > 0).length;

  const isLibraryView = viewMode !== "analytics";

  return (
    <aside className="df-sidebar" aria-label="Library navigation">
      <h4>Smart Views</h4>
      <div className="df-nav-list">
        <button
          type="button"
          className={`df-nav-item ${isLibraryView && navFilter === "all" ? "active" : ""}`}
          onClick={() => onSelectNav("all")}
        >
          <span className="df-nav-left">
            <FileStack size={15} />
            All documents
          </span>
          <span className="df-nav-count">{docs.length}</span>
        </button>

        <button
          type="button"
          className={`df-nav-item ${isLibraryView && navFilter === "starred" ? "active" : ""}`}
          onClick={() => onSelectNav("starred")}
        >
          <span className="df-nav-left">
            <Star size={15} />
            Starred
          </span>
          <span className="df-nav-count">{starredCount}</span>
        </button>

        <button
          type="button"
          className={`df-nav-item ${isLibraryView && navFilter === "expiring" ? "active" : ""}`}
          onClick={() => onSelectNav("expiring")}
        >
          <span className="df-nav-left">
            <Clock size={15} />
            Expiring &amp; Expired
          </span>
          <span className="df-nav-count">{expiringCount}</span>
        </button>

        <button
          type="button"
          className={`df-nav-item ${isLibraryView && navFilter === "sensitive" ? "active" : ""}`}
          onClick={() => onSelectNav("sensitive")}
        >
          <span className="df-nav-left">
            <ShieldAlert size={15} />
            PII Protected
          </span>
          <span className="df-nav-count">{sensitiveCount}</span>
        </button>

        <button
          type="button"
          className={`df-nav-item ${viewMode === "analytics" ? "active" : ""}`}
          onClick={onSelectAnalytics}
        >
          <span className="df-nav-left">
            <BarChart3 size={15} />
            Insights &amp; Audit
          </span>
        </button>
      </div>

      <h4>Categories</h4>
      <div className="df-nav-list">
        {CATEGORY_LIST.map((cat) => {
          const count = docs.filter((d) => d.cat === cat).length;
          return (
            <button
              key={cat}
              type="button"
              className={`df-nav-item ${isLibraryView && navFilter === cat ? "active" : ""}`}
              onClick={() => onSelectNav(cat)}
            >
              <span className="df-nav-left">
                <span
                  className="df-dot"
                  style={{ "--h": CATEGORY_HUE[cat] } as React.CSSProperties}
                />
                {cat}
              </span>
              <span className="df-nav-count">{count}</span>
            </button>
          );
        })}
      </div>

      <div className="df-privacy-box">
        <p>
          <strong>100% Local AI Vault.</strong> OCR, classification, and semantic search
          run entirely on your device. No files ever leave your laptop.
        </p>
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <button type="button" className="df-btn sm" onClick={onLoadDemo}>
            <Sparkles size={14} />
            Load Demo Dataset
          </button>
          {docs.length > 0 && (
            <button type="button" className="df-btn sm danger" onClick={onClearLibrary}>
              <Trash2 size={14} />
              Clear Library
            </button>
          )}
        </div>
      </div>
    </aside>
  );
};
