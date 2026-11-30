import { runOcrOnImage } from "./ocrEngine";

export interface ImageExtractionResult {
  text: string;
  thumb: string;
  dimensions: { width: number; height: number };
  ocrUsed: boolean;
  ocrConfidence?: number;
  note?: string;
}

function makeThumbnail(
  src: ImageBitmap,
  width: number,
  height: number
): string {
  const scale = Math.min(1, 280 / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext("2d");
  ctx?.drawImage(src, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.8);
}

export async function extractImage(
  blob: Blob,
  options: { enableOcr: boolean; onStage?: (stage: string) => void }
): Promise<ImageExtractionResult> {
  const bitmap = await createImageBitmap(blob);
  const dimensions = { width: bitmap.width, height: bitmap.height };
  const thumb = makeThumbnail(bitmap, bitmap.width, bitmap.height);
  bitmap.close();

  if (!options.enableOcr) {
    return {
      text: "",
      thumb,
      dimensions,
      ocrUsed: false,
      note: "OCR is disabled in Settings — indexed by filename and tags.",
    };
  }

  options.onStage?.("Extracting text from image (OCR)");
  const ocr = await runOcrOnImage(blob);
  if (ocr.text) {
    return {
      text: ocr.text,
      thumb,
      dimensions,
      ocrUsed: true,
      ocrConfidence: ocr.confidence,
      note: `Text extracted via local OCR (${ocr.confidence}% confidence).`,
    };
  }

  return {
    text: "",
    thumb,
    dimensions,
    ocrUsed: false,
    note: ocr.note || "No readable text detected in this image.",
  };
}
