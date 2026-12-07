import { MAX_NAME_LENGTH } from "@/normalise/rules";
import { normalise } from "@/normalise/normalise";
import { trailingZeros } from "@/normalise/warnings";
import type { ProductKnowledge, ProductName } from "@/types/productKnowledge";

export type RowStatus = "no_change" | "changed" | "too_long" | "empty";

export interface ReviewRow {
  slug: string;
  originalName: string;
  suggestedName: string;
  productType: string;
  /** Alternate names as scanned; the apply loop re-reads them fresh. */
  names: ProductName[];
  status: RowStatus;
  duplicate: boolean;
  /** Numbers like "5.0" in the suggested name (ISMP: trailing zero). Warning only. */
  trailingZeros: string[];
  ticked: boolean;
}

export function statusFor(originalName: string, suggestedName: string): RowStatus {
  const name = suggestedName.trim();
  if (name === "") return "empty";
  if (name.length > MAX_NAME_LENGTH) return "too_long";
  return name === originalName ? "no_change" : "changed";
}

/** Rows sharing a suggested name (case-insensitive) and product type. */
export function markDuplicates(rows: ReviewRow[]): ReviewRow[] {
  const key = (r: ReviewRow) => `${r.productType}\u0000${r.suggestedName.trim().toLowerCase()}`;
  const counts = new Map<string, number>();
  for (const r of rows) counts.set(key(r), (counts.get(key(r)) ?? 0) + 1);
  return rows.map((r) => {
    const duplicate = (counts.get(key(r)) ?? 0) > 1;
    return duplicate === r.duplicate ? r : { ...r, duplicate };
  });
}

/** `tick`: pre-select changed rows (false for users who can't apply). */
export function buildRows(products: ProductKnowledge[], tick = true): ReviewRow[] {
  const rows = products.map((p): ReviewRow => {
    const normalised = normalise(p.name);
    const status = statusFor(p.name, normalised);
    // Over-long suggestions keep the original name.
    const suggestedName = status === "too_long" ? p.name : normalised;
    return {
      slug: p.slug,
      originalName: p.name,
      suggestedName,
      productType: p.product_type,
      names: p.names ?? [],
      status,
      duplicate: false,
      trailingZeros: trailingZeros(suggestedName),
      ticked: tick && status === "changed",
    };
  });
  return markDuplicates(rows);
}

export function editSuggestion(rows: ReviewRow[], slug: string, value: string): ReviewRow[] {
  const next = rows.map((r) => {
    if (r.slug !== slug) return r;
    const status = statusFor(r.originalName, value);
    const ticked = status === "changed" && (r.status !== "changed" || r.ticked);
    return { ...r, suggestedName: value, status, ticked, trailingZeros: trailingZeros(value) };
  });
  return markDuplicates(next);
}

export const isTickable = (r: ReviewRow) => r.status === "changed";
