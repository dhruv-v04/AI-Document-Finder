import type { FileKind } from "../../types/document";
import { FILE_KINDS } from "../constants";
import { extractDocx } from "./docxExtractor";
import { extractImage } from "./imageExtractor";
import { extractLegacyDoc, extractZipOfficeText, stripRtf } from "./officeExtractor";
import { extractPdf } from "./pdfExtractor";
import { extractTextFile } from "./textExtractor";

export interface UnifiedExtractionResult {
  text: string;
  thumb?: string;
  pages?: number;
  ocrUsed: boolean;
  ocrConfidence?: number;
  dimensions?: { width: number; height: number };
  note?: string;
}

export function kindOfExtension(ext: string): FileKind {
  const lower = ext.toLowerCase();
  for (const [kind, extensions] of Object.entries(FILE_KINDS)) {
    if (extensions.includes(lower)) return kind as FileKind;
  }
  return "other";
}

export async function fingerprintBlob(blob: Blob, fallbackKey: string): Promise<string> {
  try {
    const buffer = await blob.arrayBuffer();
    const digest = await crypto.subtle.digest("SHA-256", buffer);
    return [...new Uint8Array(digest)]
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  } catch {
    return fallbackKey;
  }
}

export async function extractDocumentContent(
  blob: Blob,
  ext: string,
  kind: FileKind,
  options: { enableOcr: boolean; onStage?: (stage: string) => void }
): Promise<UnifiedExtractionResult> {
  if (kind === "text") {
    options.onStage?.("Reading text content");
    const res = await extractTextFile(blob, ext);
    return { text: res.text, ocrUsed: false };
  }

  if (ext === "docx") {
    options.onStage?.("Parsing Word document");
    const res = await extractDocx(blob);
    return { text: res.text, ocrUsed: false };
  }

  if (ext === "pdf") {
    options.onStage?.("Parsing PDF pages");
    return extractPdf(blob, options);
  }

  if (kind === "image") {
    return extractImage(blob, options);
  }

  if (ext === "rtf") {
    options.onStage?.("Stripping RTF markup");
    return { text: stripRtf(await blob.text()), ocrUsed: false };
  }

  if (ext === "pptx" || ext === "xlsx") {
    options.onStage?.(`Extracting ${ext.toUpperCase()} XML`);
    return { text: await extractZipOfficeText(blob, ext), ocrUsed: false };
  }

  if (ext === "doc") {
    options.onStage?.("Scanning legacy .doc binary");
    return {
      text: extractLegacyDoc(await blob.arrayBuffer()),
      ocrUsed: false,
      note: "Text from older .doc binary is extracted on a best-effort basis.",
    };
  }

  return {
    text: "",
    ocrUsed: false,
    note: "This file format is indexed by filename and tags only.",
  };
}
