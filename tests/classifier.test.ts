import { describe, expect, it } from "vitest";
import { classifyDocument, computeImportance } from "../src/core/ai/classifier";

describe("classifyDocument", () => {
  it("classifies tax documents accurately with signals", () => {
    const res = classifyDocument(
      "Form16_FY25.pdf",
      "Income Tax Department Form 16 TDS Assessment Year 2025-26 ITR challan"
    );
    expect(res.cat).toBe("Tax");
    expect(res.confidence).toBeGreaterThan(0.7);
    expect(res.signals.length).toBeGreaterThan(0);
  });

  it("classifies medical prescriptions accurately", () => {
    const res = classifyDocument(
      "scan_001.png",
      "City Hospital Patient Aarav Diagnosis Fever Prescription Rx Doctor"
    );
    expect(res.cat).toBe("Medical");
  });

  it("falls back to Other when signals are weak", () => {
    const res = classifyDocument("notes.txt", "Meeting agenda for Tuesday afternoon");
    expect(res.cat).toBe("Other");
  });
});

describe("computeImportance", () => {
  it("builds explainable factor breakdown and caps at 100", () => {
    const breakdown = computeImportance({
      score: 6,
      sensitive: 2,
      cat: "Identity",
      expiry: Date.now() + 100000,
      starred: true,
    });
    expect(breakdown.total).toBe(100);
    expect(breakdown.level).toBe("High");
    expect(breakdown.factors.length).toBeGreaterThanOrEqual(4);
  });
});
