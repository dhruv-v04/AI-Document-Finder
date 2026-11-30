import type {
  DocumentRecord,
  NavFilter,
  SearchFilters,
  SearchMatch,
  SortMode,
} from "../../types/document";
import type { FileKind } from "../../types/document";
import { SEMANTIC_SYNONYMS, STOP_WORDS } from "../constants";
import { daysUntilExpiry } from "./expiryParser";

export function parseSearchQuery(rawQuery: string): {
  filters: SearchFilters;
  terms: string[];
} {
  const filters: SearchFilters = {};
  const terms: string[] = [];

  for (const tok of rawQuery.toLowerCase().trim().split(/\s+/).filter(Boolean)) {
    const m = tok.match(/^(type|cat|tag|is|expiring):(.+)$/);
    if (m) {
      filters[m[1] as keyof SearchFilters] = m[2];
    } else {
      terms.push(tok);
    }
  }
  return { filters, terms };
}

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
}

/**
 * Damerau-Levenshtein bounded similarity for typo tolerance (e.g. "pasport" -> "passport")
 */
export function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > 2) return 99;
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + cost);
      }
    }
  }
  return dp[m][n];
}

export class HybridSearchEngine {
  private docTermFreqs = new Map<string, Map<string, number>>();
  private docLengths = new Map<string, number>();
  private docFreq = new Map<string, number>();
  private avgDocLength = 1;
  private totalDocs = 0;

  buildIndex(docs: DocumentRecord[]): void {
    this.docTermFreqs.clear();
    this.docLengths.clear();
    this.docFreq.clear();
    this.totalDocs = docs.length;

    let lengthSum = 0;
    for (const d of docs) {
      const tokens = tokenize(`${d.name} ${d.cat} ${d.tags.join(" ")} ${d.flat}`);
      const tf = new Map<string, number>();
      for (const tok of tokens) {
        tf.set(tok, (tf.get(tok) || 0) + 1);
      }
      this.docTermFreqs.set(d.id, tf);
      this.docLengths.set(d.id, Math.max(1, tokens.length));
      lengthSum += tokens.length;

      for (const uniqueTok of tf.keys()) {
        this.docFreq.set(uniqueTok, (this.docFreq.get(uniqueTok) || 0) + 1);
      }
    }
    this.avgDocLength = docs.length ? Math.max(1, lengthSum / docs.length) : 1;
  }

  private idf(term: string): number {
    const df = this.docFreq.get(term) || 0;
    return Math.log(1 + (this.totalDocs - df + 0.5) / (df + 0.5));
  }

  private bm25Score(docId: string, queryTokens: string[]): number {
    const tfMap = this.docTermFreqs.get(docId);
    if (!tfMap) return 0;
    const dl = this.docLengths.get(docId) || 1;
    const k1 = 1.5;
    const b = 0.75;

    let score = 0;
    for (const q of queryTokens) {
      const tf = tfMap.get(q) || 0;
      if (tf === 0) continue;
      const num = tf * (k1 + 1);
      const den = tf + k1 * (1 - b + (b * dl) / this.avgDocLength);
      score += this.idf(q) * (num / den);
    }
    return score;
  }

  search(
    docs: DocumentRecord[],
    options: {
      query: string;
      navFilter: NavFilter;
      kindFilter: "all" | FileKind;
      sortMode: SortMode;
      semanticExpansion: boolean;
    }
  ): SearchMatch[] {
    const { filters, terms } = parseSearchQuery(options.query);

    // Build expanded semantic concepts for natural language queries
    const expandedConcepts = new Set<string>();
    if (options.semanticExpansion) {
      for (const t of terms) {
        const synonyms = SEMANTIC_SYNONYMS[t];
        if (synonyms) {
          for (const syn of synonyms) expandedConcepts.add(syn);
        }
        // Also check partial prefix match in synonym keys
        for (const [key, syns] of Object.entries(SEMANTIC_SYNONYMS)) {
          if (key !== t && (key.startsWith(t) || t.startsWith(key)) && t.length >= 3) {
            expandedConcepts.add(key);
            for (const s of syns.slice(0, 4)) expandedConcepts.add(s);
          }
        }
      }
    }

    const filtered = docs.filter((d) => {
      if (options.navFilter === "starred" && !d.starred) return false;
      if (options.navFilter === "sensitive" && !d.sensitive) return false;
      if (options.navFilter === "expiring") {
        const left = daysUntilExpiry(d.expiry);
        if (left === null || left > 60) return false;
      }
      if (
        options.navFilter !== "all" &&
        options.navFilter !== "starred" &&
        options.navFilter !== "sensitive" &&
        options.navFilter !== "expiring" &&
        d.cat !== options.navFilter
      ) {
        return false;
      }

      if (options.kindFilter !== "all" && d.kind !== options.kindFilter) return false;
      if (filters.type && d.ext !== filters.type && d.kind !== filters.type) return false;
      if (filters.cat && !d.cat.toLowerCase().startsWith(filters.cat)) return false;
      if (filters.tag && !d.tags.some((t) => t.toLowerCase().includes(filters.tag!))) return false;
      if (filters.is === "starred" && !d.starred) return false;
      if (filters.is === "sensitive" && !d.sensitive) return false;
      if (filters.is === "ocr" && !d.ocrUsed) return false;
      if (filters.is === "expired") {
        const left = daysUntilExpiry(d.expiry);
        if (left === null || left >= 0) return false;
      }
      if (filters.expiring) {
        const windowDays = Number(filters.expiring) || 60;
        const left = daysUntilExpiry(d.expiry);
        if (left === null || left < 0 || left > windowDays) return false;
      }
      return true;
    });

    const results: SearchMatch[] = [];

    for (const d of filtered) {
      if (terms.length === 0) {
        results.push({
          doc: d,
          score: d.importance,
          lexicalScore: 0,
          semanticScore: 0,
          fuzzyScore: 0,
          matchedConcepts: [],
          terms: [],
        });
        continue;
      }

      const lowerName = d.name.toLowerCase();
      let exactTermHits = 0;
      let lexicalScore = this.bm25Score(d.id, terms) * 12;

      for (const t of terms) {
        if (lowerName.includes(t)) lexicalScore += 18;
        if (d.tags.some((tag) => tag.toLowerCase().includes(t))) lexicalScore += 12;
        if (d.hay.includes(t)) exactTermHits++;
      }

      // Fuzzy check on document vocabulary for typo tolerance
      let fuzzyScore = 0;
      const docTokens = this.docTermFreqs.get(d.id);
      if (exactTermHits < terms.length && docTokens) {
        for (const t of terms) {
          if (d.hay.includes(t) || t.length < 4) continue;
          for (const vocabWord of docTokens.keys()) {
            const dist = editDistance(t, vocabWord);
            if (dist === 1) {
              fuzzyScore += 10;
              break;
            }
            if (dist === 2 && t.length >= 6) {
              fuzzyScore += 5;
              break;
            }
          }
        }
      }

      // Semantic concept match score
      let semanticScore = 0;
      const matchedConcepts: string[] = [];
      for (const concept of expandedConcepts) {
        if (d.hay.includes(concept)) {
          semanticScore += 6.5;
          matchedConcepts.push(concept);
        }
      }

      const allTermsMatched = exactTermHits === terms.length;
      const totalRelevance =
        lexicalScore +
        fuzzyScore +
        semanticScore +
        (allTermsMatched ? 20 : 0) +
        d.importance * 0.15;

      // Require either exact match, fuzzy match, or strong semantic concept match
      if (allTermsMatched || fuzzyScore > 0 || semanticScore >= 6.5) {
        results.push({
          doc: d,
          score: Number(totalRelevance.toFixed(2)),
          lexicalScore: Number(lexicalScore.toFixed(2)),
          semanticScore: Number(semanticScore.toFixed(2)),
          fuzzyScore: Number(fuzzyScore.toFixed(2)),
          matchedConcepts: matchedConcepts.slice(0, 4),
          terms,
        });
      }
    }

    const sorters: Record<SortMode, (a: SearchMatch, b: SearchMatch) => number> = {
      relevance: (a, b) => b.score - a.score || b.doc.importance - a.doc.importance,
      importance: (a, b) => b.doc.importance - a.doc.importance || b.score - a.score,
      newest: (a, b) => b.doc.modified - a.doc.modified,
      name: (a, b) => a.doc.name.localeCompare(b.doc.name),
      expiry: (a, b) => {
        const ea = a.doc.expiry || Number.MAX_SAFE_INTEGER;
        const eb = b.doc.expiry || Number.MAX_SAFE_INTEGER;
        return ea - eb;
      },
    };

    return results.sort(sorters[options.sortMode]);
  }
}
