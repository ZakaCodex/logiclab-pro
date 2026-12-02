import type { TruthRow } from "./logic";

export function exportFilename(projectName: string, asset: string, extension: "png" | "pdf" | "json" | "svg" | "csv") {
  const slug = projectName.trim().replace(/\s+/g, "-").replace(/[^A-Za-z0-9_\-\u0600-\u06FF]/g, "").toLowerCase() || "logiclab";
  return `${slug}-${asset}.${extension}`;
}

export function truthTableRenderModel(rows: TruthRow[], outputName: string) {
  const headings = rows.length ? [...Object.keys(rows[0]!.inputs), ...Object.keys(rows[0]!.intermediates), outputName] : [outputName];
  const values = rows.map((row) => [...Object.values(row.inputs), ...Object.values(row.intermediates), row.output].map((value) => value ?? "?"));
  return { headings, values };
}
