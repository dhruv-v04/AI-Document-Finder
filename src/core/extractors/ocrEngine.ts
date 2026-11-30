import { createWorker, type Worker } from "tesseract.js";

let workerPromise: Promise<Worker> | null = null;

async function getOcrWorker(lang = "eng"): Promise<Worker> {
  if (!workerPromise) {
    workerPromise = createWorker(lang).catch((err) => {
      workerPromise = null;
      throw err;
    });
  }
  return workerPromise;
}

export interface OcrResult {
  text: string;
  confidence: number;
  note?: string;
}

export async function runOcrOnImage(
  source: HTMLCanvasElement | Blob | string,
  lang = "eng"
): Promise<OcrResult> {
  try {
    const worker = await Promise.race([
      getOcrWorker(lang),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("OCR initialization timed out")), 12000)
      ),
    ]);
    const res = await worker.recognize(source);
    return {
      text: (res.data.text || "").trim(),
      confidence: Math.round(res.data.confidence || 0),
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "OCR unavailable";
    return {
      text: "",
      confidence: 0,
      note: `OCR skipped (${message}). Indexed by filename and metadata.`,
    };
  }
}

export async function terminateOcrWorker(): Promise<void> {
  if (!workerPromise) return;
  try {
    const worker = await workerPromise;
    await worker.terminate();
  } catch {
    // ignore cleanup errors
  } finally {
    workerPromise = null;
  }
}
