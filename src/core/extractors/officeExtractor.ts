import JSZip from "jszip";

export function stripRtf(raw: string): string {
  return raw
    .replace(/\\par[d]?/g, "\n")
    .replace(/\\'[0-9a-f]{2}/gi, "")
    .replace(/\\[a-z]+-?\d* ?/gi, "")
    .replace(/[{}]/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function extractLegacyDoc(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  const runs: string[] = [];
  const wide = new TextDecoder("utf-16le").decode(
    bytes.subarray(0, bytes.length - (bytes.length % 2))
  );
  const narrow = new TextDecoder("windows-1252").decode(bytes);

  for (const s of [wide, narrow]) {
    for (const m of s.matchAll(/[A-Za-z0-9 ,.;:'"()/&@%₹$\-\n\r\t]{12,}/g)) {
      const t = m[0].trim();
      const letters = (t.match(/[A-Za-z]/g) || []).length;
      if (letters > t.length * 0.55 && /\s/.test(t)) {
        runs.push(t);
      }
    }
  }
  return [...new Set(runs)].join("\n");
}

export async function extractZipOfficeText(
  blob: Blob,
  ext: "xlsx" | "pptx"
): Promise<string> {
  const zip = await JSZip.loadAsync(await blob.arrayBuffer());
  const partNames = Object.keys(zip.files).filter((name) =>
    ext === "xlsx"
      ? name === "xl/sharedStrings.xml" || /^xl\/worksheets\/sheet\d+\.xml$/.test(name)
      : /^ppt\/slides\/slide\d+\.xml$/.test(name)
  );
  const xmlParts = await Promise.all(partNames.map((n) => zip.files[n].async("string")));
  return xmlParts
    .join(" ")
    .replace(/<\/(a:p|si|t|row)>/g, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}
