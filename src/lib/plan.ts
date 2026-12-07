import { namesAfterRename, type AlternateNameChange, type RenameJob } from "./apply";
import { isTickable, type ReviewRow } from "./review";

export interface PlanItem extends RenameJob {
  productType: string;
  alternateName: AlternateNameChange;
  /** Trailing-zero numbers ("5.0") in the new name; shown as a warning. */
  trailingZeros: string[];
}

/** Frozen list of renames the Apply button will run, built from the scanned data. */
export function buildPlan(rows: ReviewRow[]): PlanItem[] {
  return rows
    .filter((r) => r.ticked && isTickable(r))
    .map((r) => {
      const newName = r.suggestedName.trim();
      return {
        slug: r.slug,
        oldName: r.originalName,
        newName,
        productType: r.productType,
        alternateName: namesAfterRename(r.originalName, r.names, newName).alternateName,
        trailingZeros: r.trailingZeros,
      };
    });
}
