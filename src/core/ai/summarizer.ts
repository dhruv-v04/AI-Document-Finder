import type { DocumentCategory } from "../../types/document";
import { CATEGORY_KEYWORDS } from "../constants";
import { maskSensitiveText } from "./entityDetector";

export function summarizeDocument(
  flatText: string,
  cat: DocumentCategory,
  note: string
): string {
  if (!flatText.trim()) {
    return note || "Indexed by filename and metadata. No selectable text content detected.";
  }

  const masked = maskSensitiveText(flatText);
  const sentences = masked
    .split(/(?<=[.!?])\s+|\s{2,}|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 24 && s.length <= 260);

  if (sentences.length === 0) {
    return masked.slice(0, 180) + (masked.length > 180 ? "…" : "");
  }

  const domainWords =
    cat !== "Other" ? CATEGORY_KEYWORDS[cat] : [];

  const scored = sentences.slice(0, 40).map((sentence, idx) => {
    const low = sentence.toLowerCase();
    let score = idx === 0 ? 2 : 0;
    for (const kw of domainWords) {
      if (low.includes(kw)) score += 3;
    }
    if (/\d{2,4}/.test(sentence)) score += 1.5;
    if (/(valid|expir|total|amount|date|patient|account|issued|number)/i.test(sentence)) {
      score += 2;
    }
    return { sentence, idx, score };
  });

  const top = scored
    .sort((a, b) => b.score - a.score)
    .slice(0, 2)
    .sort((a, b) => a.idx - b.idx)
    .map((s) => s.sentence);

  const summary = top.join(" ");
  return summary.length > 260 ? summary.slice(0, 257) + "…" : summary;
}
