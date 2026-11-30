import { describe, expect, it } from "vitest";
import {
  findExpiryTimestamp,
  getExpiryStatus,
  parseDateString,
} from "../src/core/ai/expiryParser";

describe("expiryParser", () => {
  it("parses ISO, slash, and textual dates", () => {
    expect(parseDateString("2028-04-15")?.getFullYear()).toBe(2028);
    expect(parseDateString("12/03/2027")?.getMonth()).toBe(2);
    expect(parseDateString("5 Jan 2029")?.getFullYear()).toBe(2029);
  });

  it("extracts latest expiry date from text", () => {
    const ts = findExpiryTimestamp("Issued 2024. Valid till 20/11/2028.");
    expect(new Date(ts).getFullYear()).toBe(2028);
  });

  it("computes expired and expiring-soon statuses accurately", () => {
    const now = new Date("2026-11-01T00:00:00Z").getTime();
    const expired = getExpiryStatus(now - 5 * 86_400_000, now);
    expect(expired.status).toBe("expired");

    const soon = getExpiryStatus(now + 20 * 86_400_000, now);
    expect(soon.status).toBe("soon");
    expect(soon.days).toBe(20);
  });
});
