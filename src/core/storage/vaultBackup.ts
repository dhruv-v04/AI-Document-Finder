import type { DocumentRecord } from "../../types/document";

function triggerDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportIndexAsJson(docs: DocumentRecord[]): void {
  const payload = {
    exportedAt: new Date().toISOString(),
    app: "Docfinder",
    version: "1.0.0",
    count: docs.length,
    documents: docs.map((d) => ({
      id: d.id,
      name: d.name,
      ext: d.ext,
      kind: d.kind,
      size: d.size,
      modified: new Date(d.modified).toISOString(),
      category: d.cat,
      categoryConfidence: d.catConfidence,
      importance: d.importance,
      tags: d.tags,
      starred: d.starred,
      expiry: d.expiry ? new Date(d.expiry).toISOString() : null,
      sensitiveCount: d.sensitive,
      entityTypes: [...new Set(d.entities.map((e) => e.label))],
      summary: d.summary,
      path: d.path || d.fullPath || "",
    })),
  };

  triggerDownload(
    `docfinder-index-${new Date().toISOString().slice(0, 10)}.json`,
    JSON.stringify(payload, null, 2),
    "application/json"
  );
}

export function exportAuditCsv(docs: DocumentRecord[]): void {
  const header = [
    "Name",
    "Type",
    "Category",
    "Importance",
    "Sensitive IDs",
    "Expiry Date",
    "Starred",
    "Tags",
    "Size (Bytes)",
    "Modified",
  ];
  const csvEsc = (v: string | number | boolean) =>
    `"${String(v).replace(/"/g, '""')}"`;

  const rows = docs.map((d) =>
    [
      d.name,
      d.ext.toUpperCase(),
      d.cat,
      d.importance,
      d.sensitive,
      d.expiry ? new Date(d.expiry).toISOString().slice(0, 10) : "",
      d.starred ? "Yes" : "No",
      d.tags.join("; "),
      d.size,
      new Date(d.modified).toISOString().slice(0, 10),
    ]
      .map(csvEsc)
      .join(",")
  );

  triggerDownload(
    `docfinder-audit-${new Date().toISOString().slice(0, 10)}.csv`,
    [header.map(csvEsc).join(","), ...rows].join("\n"),
    "text/csv;charset=utf-8"
  );
}
