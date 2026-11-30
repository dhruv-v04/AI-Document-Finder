import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  base: "./",
  build: {
    outDir: "dist",
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          pdf: ["pdfjs-dist"],
          ocr: ["tesseract.js"],
          office: ["mammoth", "jszip"],
        },
      },
    },
  },
});
