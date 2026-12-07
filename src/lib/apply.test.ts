import { describe, expect, it, vi } from "vitest";

import { ApiError } from "@/api/client";
import type { ProductKnowledge, ProductKnowledgeRename } from "@/types/productKnowledge";

import { applyRenames, cacheLength, type ApplyApi } from "./apply";
import { reportCsv } from "./csv";

const product = (slug: string, name: string, extra: Partial<ProductKnowledge> = {}) =>
  ({
    id: slug,
    slug,
    slug_config: { slug_value: slug.replace(/^f-[0-9a-f-]{36}-/, "") },
    name,
    names: null,
    status: "active",
    product_type: "medication",
    base_unit: { system: "http://unitsofmeasure.org", code: "{tbl}", display: "tablets" },
    is_instance_level: false,
    ...extra,
  }) as ProductKnowledge;

function fakeApi(db: Record<string, ProductKnowledge>) {
  const puts: [string, ProductKnowledgeRename][] = [];
  const api: ApplyApi = {
    getProduct: vi.fn(async (slug: string) => {
      if (!db[slug]) throw new ApiError("not_found", 404);
      return db[slug];
    }),
    renameProduct: vi.fn(async (slug: string, payload: ProductKnowledgeRename) => {
      puts.push([slug, payload]);
      return {};
    }),
  };
  return { api, puts };
}

const run = (jobs: Parameters<typeof applyRenames>[0], api: ApplyApi, shouldStop = () => false) =>
  applyRenames(jobs, { api, shouldStop, onResult: () => {} });

describe("applyRenames", () => {
  it("sends the minimal payload and keeps the old name", async () => {
    const { api, puts } = fakeApi({
      a: product("a", "PCM TAB", { names: [{ name_type: "trade_name", name: "Dolo" }] }),
    });
    const [r] = await run([{ slug: "a", oldName: "PCM TAB", newName: "PCM Tablet" }], api);
    expect(r.outcome).toBe("updated");
    expect(puts[0][1]).toEqual({
      status: "active",
      product_type: "medication",
      base_unit: { system: "http://unitsofmeasure.org", code: "{tbl}", display: "tablets" },
      slug_value: "a",
      name: "PCM Tablet",
      names: [
        { name_type: "trade_name", name: "Dolo" },
        { name_type: "original_name", name: "PCM TAB" },
      ],
    });
  });

  it("does not duplicate an old name already in names", async () => {
    const { api, puts } = fakeApi({
      a: product("a", "X", { names: [{ name_type: "alias", name: "X" }] }),
    });
    await run([{ slug: "a", oldName: "X", newName: "Y" }], api);
    expect(puts[0][1].names).toEqual([{ name_type: "alias", name: "X" }]);
  });

  it("skips rows renamed since the scan or deleted", async () => {
    const { api, puts } = fakeApi({ a: product("a", "Edited elsewhere") });
    const results = await run(
      [
        { slug: "a", oldName: "Original", newName: "New" },
        { slug: "gone", oldName: "Old", newName: "New" },
      ],
      api,
    );
    expect(results.map((r) => r.outcome)).toEqual(["skipped_changed", "skipped_not_found"]);
    expect(puts).toHaveLength(0);
  });

  it("records backend validation errors and carries on", async () => {
    const { api } = fakeApi({ a: product("a", "A"), b: product("b", "B") });
    api.renameProduct = vi.fn(async (slug: string) => {
      if (slug === "a") throw new ApiError("validation", 400, ["Invalid base unit"]);
      return {};
    });
    const results = await run(
      [
        { slug: "a", oldName: "A", newName: "A1" },
        { slug: "b", oldName: "B", newName: "B1" },
      ],
      api,
    );
    expect(results[0]).toMatchObject({ outcome: "failed", message: "Invalid base unit" });
    expect(results[1].outcome).toBe("updated");
  });

  it("drops the original name when names_cache would overflow", async () => {
    const big = [{ name_type: "alias" as const, name: "x".repeat(1990) }];
    const { api, puts } = fakeApi({ a: product("a", "Old", { names: big }) });
    const [r] = await run([{ slug: "a", oldName: "Old", newName: "New" }], api);
    expect(r).toMatchObject({ outcome: "updated", originalNameDropped: true });
    expect(puts[0][1].names).toEqual(big);
  });

  it("stops starting new rows once cancelled", async () => {
    const db = Object.fromEntries(
      Array.from({ length: 20 }, (_, i) => [`s${i}`, product(`s${i}`, `n${i}`)]),
    );
    const { api, puts } = fakeApi(db);
    let done = 0;
    const results = await applyRenames(
      Object.keys(db).map((slug, i) => ({ slug, oldName: `n${i}`, newName: `N${i}` })),
      { api, concurrency: 4, shouldStop: () => done >= 5, onResult: () => done++ },
    );
    const updated = results.filter((r) => r.outcome === "updated").length;
    expect(updated).toBe(puts.length);
    expect(updated).toBeLessThan(20);
    expect(results.filter((r) => r.outcome === "cancelled")).toHaveLength(20 - updated);
  });

  it("stops after a session expiry", async () => {
    const { api } = fakeApi({ a: product("a", "A"), b: product("b", "B") });
    api.getProduct = vi.fn(async () => {
      throw new ApiError("session_expired", 401);
    });
    const results = await applyRenames(
      [
        { slug: "a", oldName: "A", newName: "A1" },
        { slug: "b", oldName: "B", newName: "B1" },
      ],
      { api, concurrency: 1, shouldStop: () => false, onResult: () => {} },
    );
    expect(results.map((r) => r.outcome)).toEqual(["failed", "cancelled"]);
  });
});

describe("cacheLength", () => {
  it("matches the backend's names_cache construction", () => {
    const names = [{ name_type: "alias" as const, name: "abc" }];
    const backend = `${"Name"} ` + names.map((n) => ` ${n.name} `).join("");
    expect(cacheLength("Name", names)).toBe(backend.length);
  });
});

describe("reportCsv", () => {
  it("quotes cells and includes every result", () => {
    const csv = reportCsv([
      { slug: "a", oldName: 'Say "hi", ok', newName: "B", outcome: "updated" },
      { slug: "b", oldName: "C", newName: "D", outcome: "failed", message: "bad" },
    ]);
    expect(csv).toBe(
      'slug,old_name,new_name,result,message\r\na,"Say ""hi"", ok",B,updated,\r\nb,C,D,failed,bad\r\n',
    );
  });
});
