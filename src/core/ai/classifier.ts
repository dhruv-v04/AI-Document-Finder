import type {
  DocumentCategory,
  ImportanceBreakdown,
  ImportanceFactor,
} from "../../types/document";
import { CATEGORY_KEYWORDS } from "../constants";

const COMPILED_CATEGORY_RX = Object.entries(CATEGORY_KEYWORDS).map(([cat, keywords]) => ({
  cat: cat as Exclude<DocumentCategory, "Other">,
  patterns: keywords.map((kw) => ({
    kw,
    rx: new RegExp(`\\b${kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "gi"),
  })),
}));

export interface ClassificationResult {
  cat: DocumentCategory;
  score: number;
  confidence: number;
  signals: string[];
}

export function classifyDocument(name: string, text: string): ClassificationResult {
  const lowerName = name.toLowerCase();
  const sampleText = text.toLowerCase().slice(0, 65000);

  let bestCat: DocumentCategory = "Other";
  let bestScore = 0;
  let secondScore = 0;
  let bestSignals: string[] = [];

  for (const entry of COMPILED_CATEGORY_RX) {
    let score = 0;
    const signals: string[] = [];

    for (const { kw, rx } of entry.patterns) {
      const nameHits = (lowerName.match(rx) || []).length;
      const bodyHits = Math.min((sampleText.match(rx) || []).length, 3);
      if (nameHits > 0 || bodyHits > 0) {
        score += nameHits * 3 + bodyHits;
        signals.push(kw);
      }
    }

    if (score > bestScore) {
      secondScore = bestScore;
      bestScore = score;
      bestCat = entry.cat;
      bestSignals = signals;
    } else if (score > secondScore) {
      secondScore = score;
    }
  }

  if (bestScore < 2) {
    return {
      cat: "Other",
      score: bestScore,
      confidence: bestScore === 1 ? 0.35 : 0.2,
      signals: bestSignals.slice(0, 4),
    };
  }

  const margin = Math.max(0, bestScore - secondScore);
  const confidence = Math.min(0.99, 0.52 + bestScore * 0.05 + margin * 0.03);

  return {
    cat: bestCat,
    score: bestScore,
    confidence: Number(confidence.toFixed(2)),
    signals: bestSignals.slice(0, 5),
  };
}

export function computeImportance(input: {
  score: number;
  sensitive: number;
  cat: DocumentCategory;
  expiry: number;
  starred: boolean;
}): ImportanceBreakdown {
  const factors: ImportanceFactor[] = [];

  const keywordPts = Math.min(40, input.score * 8);
  if (keywordPts > 0) {
    factors.push({ label: "Domain keyword density", points: keywordPts });
  }

  const sensitivePts = Math.min(35, input.sensitive * 20);
  if (sensitivePts > 0) {
    factors.push({
      label: `Contains ${input.sensitive} sensitive ID${input.sensitive > 1 ? "s" : ""}`,
      points: sensitivePts,
    });
  }

  if (input.cat !== "Other") {
    factors.push({ label: `Classified as ${input.cat}`, points: 10 });
  }

  if (input.expiry > 0) {
    factors.push({ label: "Has validity / expiry deadline", points: 15 });
  }

  if (input.starred) {
    factors.push({ label: "Starred by user", points: 10 });
  }

  const rawTotal = factors.reduce((sum, f) => sum + f.points, 0);
  const total = Math.min(100, rawTotal);
  const level = total >= 60 ? "High" : total >= 30 ? "Medium" : "Low";

  return { total, level, factors };
}
