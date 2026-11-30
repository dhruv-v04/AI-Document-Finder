import type { DetectedEntity } from "../../types/document";

interface PatternSpec {
  type: DetectedEntity["type"];
  label: string;
  regex: RegExp;
  sensitive: boolean;
  validate?: (value: string) => boolean;
  mask: (value: string) => string;
}

function luhnCheck(raw: string): boolean {
  const digits = raw.replace(/\D/g, "");
  if (digits.length < 13 || digits.length > 19) return false;
  let sum = 0;
  let doubleNext = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = Number(digits[i]);
    if (doubleNext) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    doubleNext = !doubleNext;
  }
  return sum % 10 === 0;
}

function maskKeepLast(value: string, keep = 4): string {
  let seen = 0;
  const chars = [...value];
  for (let i = chars.length - 1; i >= 0; i--) {
    if (/[A-Za-z0-9]/.test(chars[i])) {
      if (seen < keep) {
        seen++;
      } else {
        chars[i] = "•";
      }
    }
  }
  return chars.join("");
}

const ENTITY_PATTERNS: PatternSpec[] = [
  {
    type: "aadhaar",
    label: "Aadhaar Number",
    regex: /\b\d{4}[\s-]\d{4}[\s-]\d{4}\b/g,
    sensitive: true,
    mask: (v) => maskKeepLast(v, 4),
  },
  {
    type: "pan",
    label: "PAN Card",
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/g,
    sensitive: true,
    mask: (v) => maskKeepLast(v, 3),
  },
  {
    type: "passport",
    label: "Passport Number",
    regex: /\b[A-Z]\d{7}\b/g,
    sensitive: true,
    mask: (v) => maskKeepLast(v, 3),
  },
  {
    type: "ssn",
    label: "SSN / Tax ID",
    regex: /\b\d{3}-\d{2}-\d{4}\b/g,
    sensitive: true,
    mask: (v) => maskKeepLast(v, 4),
  },
  {
    type: "card",
    label: "Payment Card",
    regex: /\b(?:\d{4}[\s-]?){3}\d{1,7}\b/g,
    sensitive: true,
    validate: luhnCheck,
    mask: (v) => maskKeepLast(v, 4),
  },
  {
    type: "email",
    label: "Email",
    regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    sensitive: false,
    mask: (v) => v,
  },
  {
    type: "phone",
    label: "Phone",
    regex: /(?:\+?\d{1,3}[\s-]?)?\(?\d{3,5}\)?[\s-]?\d{3}[\s-]?\d{4}\b/g,
    sensitive: false,
    mask: (v) => maskKeepLast(v, 4),
  },
  {
    type: "amount",
    label: "Amount",
    regex: /(?:₹|INR|\$|USD|EUR|€|£)\s?\d[\d,]*(?:\.\d{1,2})?\b/g,
    sensitive: false,
    mask: (v) => v,
  },
];

const SENSITIVE_TYPES = new Set<DetectedEntity["type"]>([
  "aadhaar",
  "pan",
  "passport",
  "ssn",
  "card",
]);

export function detectEntities(text: string): {
  entities: DetectedEntity[];
  sensitiveCount: number;
} {
  const seen = new Set<string>();
  const entities: DetectedEntity[] = [];
  let sensitiveCount = 0;

  for (const spec of ENTITY_PATTERNS) {
    const matches = text.matchAll(spec.regex);
    for (const m of matches) {
      const val = m[0].trim();
      if (spec.validate && !spec.validate(val)) continue;
      const key = `${spec.type}:${val}`;
      if (seen.has(key)) continue;
      seen.add(key);

      if (spec.sensitive) sensitiveCount++;
      entities.push({
        type: spec.type,
        label: spec.label,
        value: val,
        maskedValue: spec.mask(val),
      });
      if (entities.length >= 25) break;
    }
    if (entities.length >= 25) break;
  }

  return { entities, sensitiveCount };
}

export function maskSensitiveText(text: string): string {
  let masked = text;
  for (const spec of ENTITY_PATTERNS) {
    if (!spec.sensitive) continue;
    masked = masked.replace(spec.regex, (match) => {
      if (spec.validate && !spec.validate(match)) return match;
      return spec.mask(match);
    });
  }
  return masked;
}

export function isSensitiveEntityType(type: DetectedEntity["type"]): boolean {
  return SENSITIVE_TYPES.has(type);
}
