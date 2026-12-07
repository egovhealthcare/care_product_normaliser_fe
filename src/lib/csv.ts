import type { ApplyResult } from "./apply";
import type { PlanItem } from "./plan";

const cell = (v: string) => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

const toCsv = (header: string[], rows: string[][]) =>
  [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";

export function reportCsv(results: ApplyResult[]): string {
  return toCsv(
    ["slug", "old_name", "new_name", "result", "message"],
    results.map((r) => [
      r.slug,
      r.oldName,
      r.newName,
      r.outcome,
      r.message ?? (r.originalNameDropped ? "old name not kept (names_cache limit)" : ""),
    ]),
  );
}

export function planCsv(plan: PlanItem[]): string {
  return toCsv(
    ["slug", "product_type", "old_name", "new_name", "alternate_name", "warnings"],
    plan.map((p) => [
      p.slug,
      p.productType,
      p.oldName,
      p.newName,
      p.alternateName,
      p.trailingZeros.length ? `trailing zero: ${p.trailingZeros.join(" ")}` : "",
    ]),
  );
}

export function downloadCsv(filename: string, csv: string) {
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
