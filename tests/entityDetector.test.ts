import { describe, expect, it } from "vitest";
import { detectEntities, maskSensitiveText } from "../src/core/ai/entityDetector";

describe("detectEntities & maskSensitiveText", () => {
  it("detects Aadhaar, PAN, Passport, email, and amounts", () => {
    const sample =
      "Passport M4829103 Aadhaar 4821 9034 7712 PAN ABCDE1234F Email aarav@example.com Total INR 14250";
    const res = detectEntities(sample);
    expect(res.sensitiveCount).toBe(3);
    expect(res.entities.some((e) => e.type === "aadhaar")).toBe(true);
    expect(res.entities.some((e) => e.type === "pan")).toBe(true);
    expect(res.entities.some((e) => e.type === "passport")).toBe(true);
    expect(res.entities.some((e) => e.type === "email")).toBe(true);
    expect(res.entities.some((e) => e.type === "amount")).toBe(true);

    const masked = maskSensitiveText(sample);
    expect(masked).not.toContain("4821 9034 7712");
    expect(masked).not.toContain("ABCDE1234F");
    expect(masked).not.toContain("M4829103");
    expect(masked).toContain("7712");
  });
});
