import React from "react";
import { AlertTriangle, Clock, ShieldCheck } from "lucide-react";
import { daysUntilExpiry } from "../core/ai/expiryParser";
import type { DocumentRecord } from "../types/document";

interface AlertBannerProps {
  docs: DocumentRecord[];
  onQuickQuery: (q: string) => void;
}

export const AlertBanner: React.FC<AlertBannerProps> = ({ docs, onQuickQuery }) => {
  const expired = docs.filter((d) => {
    const left = daysUntilExpiry(d.expiry);
    return left !== null && left < 0;
  }).length;

  const soon = docs.filter((d) => {
    const left = daysUntilExpiry(d.expiry);
    return left !== null && left >= 0 && left <= 60;
  }).length;

  const ocrCount = docs.filter((d) => d.ocrUsed).length;

  if (!expired && !soon && !ocrCount) return null;

  return (
    <div className="df-alerts">
      {expired > 0 && (
        <button
          type="button"
          className="df-alert-pill bad"
          onClick={() => onQuickQuery("is:expired")}
        >
          <AlertTriangle size={14} />
          {expired} expired document{expired > 1 ? "s" : ""}
        </button>
      )}

      {soon > 0 && (
        <button
          type="button"
          className="df-alert-pill"
          onClick={() => onQuickQuery("expiring:soon")}
        >
          <Clock size={14} />
          {soon} expiring within 60 days
        </button>
      )}

      {ocrCount > 0 && (
        <button
          type="button"
          className="df-alert-pill"
          style={{ borderColor: "var(--accent)", background: "var(--accent-soft)" }}
          onClick={() => onQuickQuery("is:ocr")}
        >
          <ShieldCheck size={14} />
          {ocrCount} OCR-indexed scan{ocrCount > 1 ? "s" : ""}
        </button>
      )}
    </div>
  );
};
