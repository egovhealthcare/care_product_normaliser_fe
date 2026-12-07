import type { ApplyResult } from "./apply";

const cell = (v: string) => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

export function reportCsv(results: ApplyResult[]): string {
  const header = ["slug", "old_name", "new_name", "result", "message"];
  const lines = results.map((r) => {
    const message =
      r.message ?? (r.originalNameDropped ? "old name not kept (names_cache limit)" : "");
    return [r.slug, r.oldName, r.newName, r.outcome, message].map(cell).join(",");
  });
  return [header.join(","), ...lines].join("\r\n") + "\r\n";
}

export function downloadCsv(filename: string, csv: string) {
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
