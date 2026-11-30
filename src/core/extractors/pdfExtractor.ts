import * as pdfjsLib from "pdfjs-dist";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { runOcrOnImage } from "./ocrEngine";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface PdfExtractionResult {
  text: string;
  thumb: string;
  pages: number;
  ocrUsed: boolean;
  ocrConfidence?: number;
  note?: string;
}

export async function extractPdf(
  blob: Blob,
  options: { enableOcr: boolean; onStage?: (stage: string) => void }
): Promise<PdfExtractionResult> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;

  let text = "";
  let thumb = "";
  const maxPages = Math.min(pdf.numPages, 40);

  for (let i = 1; i <= maxPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const pageText = content.items
      .map((item) => ("str" in item ? item.str : ""))
      .join(" ");
    text += pageText + "\n";

    if (i === 1) {
      const vp0 = page.getViewport({ scale: 1 });
      const vp = page.getViewport({ scale: 260 / Math.max(vp0.width, vp0.height) });
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(vp.width);
      canvas.height = Math.round(vp.height);
      const ctx = canvas.getContext("2d");
      if (ctx) {
        await page.render({ canvasContext: ctx, viewport: vp }).promise;
        thumb = canvas.toDataURL("image/jpeg", 0.78);
      }
    }
  }

  let ocrUsed = false;
  let ocrConfidence: number | undefined;
  let note: string | undefined;

  if (text.trim().length < 25) {
    if (options.enableOcr) {
      options.onStage?.("Running OCR on scanned PDF");
      const ocrPages = Math.min(pdf.numPages, 3);
      const chunks: string[] = [];
      let confSum = 0;
      let confCount = 0;

      for (let i = 1; i <= ocrPages; i++) {
        const page = await pdf.getPage(i);
        const vp = page.getViewport({ scale: 2.0 });
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(vp.width);
        canvas.height = Math.round(vp.height);
        const ctx = canvas.getContext("2d");
        if (!ctx) continue;
        await page.render({ canvasContext: ctx, viewport: vp }).promise;
        const ocr = await runOcrOnImage(canvas);
        if (ocr.text) {
          chunks.push(ocr.text);
          confSum += ocr.confidence;
          confCount++;
        } else if (ocr.note && !note) {
          note = ocr.note;
        }
      }

      if (chunks.length) {
        text = chunks.join("\n");
        ocrUsed = true;
        ocrConfidence = Math.round(confSum / confCount);
        note = `Scanned PDF read via local OCR (${ocrConfidence}% confidence).`;
      } else if (!note) {
        note = "No selectable text found in this scanned PDF.";
      }
    } else {
      note = "No selectable text — scanned PDF (enable OCR in Settings to extract text).";
    }
  }

  return { text, thumb, pages: pdf.numPages, ocrUsed, ocrConfidence, note };
}
