import { ApiError } from "@/api/client";
import type {
  ProductKnowledge,
  ProductKnowledgeRename,
  ProductName,
} from "@/types/productKnowledge";

export type ApplyOutcome =
  | "updated"
  | "skipped_not_found"
  | "skipped_changed"
  | "failed"
  | "cancelled";

export interface RenameJob {
  slug: string;
  oldName: string;
  newName: string;
}

export interface ApplyResult extends RenameJob {
  outcome: ApplyOutcome;
  message?: string;
  /** Set when the old name could not be kept as an alternate name. */
  originalNameDropped?: boolean;
}

export interface ApplyApi {
  getProduct(slug: string): Promise<ProductKnowledge>;
  renameProduct(slug: string, payload: ProductKnowledgeRename): Promise<unknown>;
}

// Mirrors ProductKnowledge.save() building names_cache (max_length 2048),
// with headroom.
export const NAMES_CACHE_LIMIT = 2000;
export const cacheLength = (name: string, names: ProductName[]) =>
  name.length + 1 + names.reduce((sum, n) => sum + n.name.length + 2, 0);

/** What happens to the old name: added as original_name, already there, or dropped (cache full). */
export type AlternateNameChange = "added" | "already_present" | "dropped";

/** Alternate names to send with a rename. Shared by the plan and the apply loop. */
export function namesAfterRename(
  oldName: string,
  names: ProductName[],
  newName: string,
): { names: ProductName[]; alternateName: AlternateNameChange } {
  if (names.some((n) => n.name === oldName)) return { names, alternateName: "already_present" };
  const candidate: ProductName[] = [...names, { name_type: "original_name", name: oldName }];
  return cacheLength(newName, candidate) <= NAMES_CACHE_LIMIT
    ? { names: candidate, alternateName: "added" }
    : { names, alternateName: "dropped" };
}

const errorMessage = (e: unknown) =>
  e instanceof ApiError ? e.message : e instanceof Error ? e.message : String(e);

async function renameOne(job: RenameJob, api: ApplyApi): Promise<ApplyResult> {
  let fresh: ProductKnowledge;
  try {
    fresh = await api.getProduct(job.slug);
  } catch (e) {
    if (e instanceof ApiError && e.kind === "not_found") {
      return { ...job, outcome: "skipped_not_found" };
    }
    throw e;
  }
  if (fresh.name !== job.oldName) {
    return { ...job, outcome: "skipped_changed", message: `current name: ${fresh.name}` };
  }

  const { names, alternateName } = namesAfterRename(fresh.name, fresh.names ?? [], job.newName);
  const originalNameDropped = alternateName === "dropped";

  await api.renameProduct(job.slug, {
    status: fresh.status,
    product_type: fresh.product_type,
    base_unit: fresh.base_unit,
    slug_value: fresh.slug_config.slug_value,
    name: job.newName,
    names,
  });
  return { ...job, outcome: "updated", originalNameDropped };
}

export interface ApplyOptions {
  api: ApplyApi;
  concurrency?: number;
  shouldStop: () => boolean;
  onResult: (result: ApplyResult) => void;
}

/**
 * Rename each job with a fresh read first. Workers stop picking up jobs once
 * `shouldStop()` is true or the session expires; in-flight requests finish.
 * Jobs never started are reported as "cancelled".
 */
export async function applyRenames(jobs: RenameJob[], opts: ApplyOptions): Promise<ApplyResult[]> {
  const results: ApplyResult[] = new Array(jobs.length);
  let next = 0;
  let sessionExpired = false;
  const record = (i: number, r: ApplyResult) => {
    results[i] = r;
    opts.onResult(r);
  };

  const worker = async () => {
    while (next < jobs.length && !opts.shouldStop() && !sessionExpired) {
      const i = next++;
      try {
        record(i, await renameOne(jobs[i], opts.api));
      } catch (e) {
        if (e instanceof ApiError && e.kind === "session_expired") sessionExpired = true;
        record(i, { ...jobs[i], outcome: "failed", message: errorMessage(e) });
      }
    }
  };

  await Promise.all(Array.from({ length: opts.concurrency ?? 4 }, worker));

  jobs.forEach((job, i) => {
    if (!results[i]) record(i, { ...job, outcome: "cancelled" });
  });
  return results;
}
