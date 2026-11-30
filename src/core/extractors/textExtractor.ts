export async function extractTextFile(blob: Blob, ext: string): Promise<{ text: string }> {
  let content = await blob.text();
  if (ext === "html" || ext === "htm") {
    const doc = new DOMParser().parseFromString(content, "text/html");
    content = doc.body?.textContent || content;
  } else if (ext === "json") {
    try {
      const parsed = JSON.parse(content);
      content = JSON.stringify(parsed, null, 2);
    } catch {
      // keep raw text if invalid JSON
    }
  }
  return { text: content };
}
