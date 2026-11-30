const DAY_MS = 86_400_000;
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

const EXPIRY_REGEX =
  /(?:valid\s*(?:till|until|upto|up to|through|thru)|expir(?:y|es|ation)(?:\s*date)?|due\s*(?:date|by)|renewal\s*date)\s*[:\-]?\s*(\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}|\d{1,2}(?:st|nd|rd|th)?\s+[A-Za-z]{3,9},?\s+\d{4}|[A-Za-z]{3,9}\s+\d{1,2}(?:st|nd|rd|th)?,?\s+\d{4}|\d{4}-\d{2}-\d{2})/gi;

export function parseDateString(raw: string): Date | null {
  const s = raw.trim();
  let m: RegExpMatchArray | null;

  if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/))) {
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    return Number.isNaN(d.getTime()) ? null : d;
  }

  if ((m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/))) {
    const year = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
    const p1 = Number(m[1]);
    const p2 = Number(m[2]);
    // Support DD/MM/YYYY by default, fallback to MM/DD/YYYY if p2 > 12
    const month = p2 <= 12 ? p2 - 1 : p1 - 1;
    const day = p2 <= 12 ? p1 : p2;
    const d = new Date(year, month, day);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  if ((m = s.match(/^(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]{3})[a-z]*,?\s+(\d{4})$/))) {
    const mo = MONTHS.indexOf(m[2].toLowerCase());
    if (mo > -1) {
      return new Date(Number(m[3]), mo, Number(m[1]));
    }
  }

  if ((m = s.match(/^([A-Za-z]{3})[a-z]*\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})$/))) {
    const mo = MONTHS.indexOf(m[1].toLowerCase());
    if (mo > -1) {
      return new Date(Number(m[3]), mo, Number(m[2]));
    }
  }

  return null;
}

export function findExpiryTimestamp(text: string): number {
  const dates: number[] = [];
  for (const match of text.matchAll(EXPIRY_REGEX)) {
    const parsed = parseDateString(match[1]);
    if (parsed && parsed.getFullYear() > 2000 && parsed.getFullYear() < 2100) {
      dates.push(parsed.getTime());
    }
  }
  return dates.length ? Math.max(...dates) : 0;
}

export function daysUntilExpiry(expiryMs: number, nowMs = Date.now()): number | null {
  if (!expiryMs) return null;
  return Math.ceil((expiryMs - nowMs) / DAY_MS);
}

export interface ExpiryStatus {
  status: "none" | "expired" | "soon" | "valid";
  days: number | null;
  label: string;
}

export function getExpiryStatus(expiryMs: number, nowMs = Date.now()): ExpiryStatus {
  const days = daysUntilExpiry(expiryMs, nowMs);
  if (days === null) {
    return { status: "none", days: null, label: "" };
  }
  if (days < 0) {
    return { status: "expired", days, label: `Expired ${Math.abs(days)}d ago` };
  }
  if (days === 0) {
    return { status: "soon", days: 0, label: "Expires today" };
  }
  if (days <= 60) {
    return { status: "soon", days, label: `Expires in ${days}d` };
  }
  return {
    status: "valid",
    days,
    label: `Valid till ${new Date(expiryMs).toLocaleDateString()}`,
  };
}
