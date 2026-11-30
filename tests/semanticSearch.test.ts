import { describe, expect, it } from "vitest";
import { HybridSearchEngine, parseSearchQuery } from "../src/core/ai/semanticSearch";
import type { DocumentRecord } from "../src/types/document";

function makeMockDoc(partial: Partial<DocumentRecord>): DocumentRecord {
  const flat = partial.flat || "";
  const name = partial.name || "doc.txt";
  const cat = partial.cat || "Other";
  const tags = partial.tags || [];
  return {
    id: partial.id || name,
    hash: name,
    name,
    ext: partial.ext || "txt",
    kind: partial.kind || "text",
    size: 1024,
    modified: Date.now(),
    added: Date.now(),
    flat,
    summary: flat,
    cat,
    catConfidence: 0.9,
    catSignals: [],
    score: 3,
    tags,
    starred: Boolean(partial.starred),
    thumb: "",
    note: "",
    pages: 0,
    ocrUsed: Boolean(partial.ocrUsed),
    blob: new Blob([flat]),
    path: "",
    expiry: partial.expiry || 0,
    sensitive: partial.sensitive || 0,
    entities: [],
    importance: partial.importance || 50,
    importanceBreakdown: { total: partial.importance || 50, level: "Medium", factors: [] },
    hay: `${name} ${cat} ${tags.join(" ")} ${flat}`.toLowerCase(),
  };
}

describe("HybridSearchEngine", () => {
  it("parses search operators cleanly", () => {
    const parsed = parseSearchQuery("type:pdf cat:tax expiring:soon form 16");
    expect(parsed.filters).toEqual({ type: "pdf", cat: "tax", expiring: "soon" });
    expect(parsed.terms).toEqual(["form", "16"]);
  });

  it("finds documents via semantic concept expansion and fuzzy typo tolerance", () => {
    const docs = [
      makeMockDoc({
        id: "1",
        name: "Form16_2025.pdf",
        ext: "pdf",
        kind: "pdf",
        cat: "Tax",
        flat: "Income tax TDS certificate and employee payslip summary",
        importance: 80,
      }),
      makeMockDoc({
        id: "2",
        name: "Passport_Scan.png",
        ext: "png",
        kind: "image",
        cat: "Identity",
        ocrUsed: true,
        flat: "Official passport travel document nationality",
        importance: 90,
      }),
    ];

    const engine = new HybridSearchEngine();
    engine.buildIndex(docs);

    // Semantic query: "salary" -> matches "payslip" & "form 16"
    const salaryResults = engine.search(docs, {
      query: "salary",
      navFilter: "all",
      kindFilter: "all",
      sortMode: "relevance",
      semanticExpansion: true,
    });
    expect(salaryResults.length).toBe(1);
    expect(salaryResults[0].doc.id).toBe("1");
    expect(salaryResults[0].matchedConcepts.length).toBeGreaterThan(0);

    // Fuzzy typo tolerance: "pasport" -> matches "passport"
    const typoResults = engine.search(docs, {
      query: "pasport",
      navFilter: "all",
      kindFilter: "all",
      sortMode: "relevance",
      semanticExpansion: true,
    });
    expect(typoResults.length).toBe(1);
    expect(typoResults[0].doc.id).toBe("2");
  });
});
