import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ProductKnowledge } from "@/types/productKnowledge";

import { request } from "./client";
import { listFacilityProducts } from "./productKnowledge";

vi.mock("./client", () => ({ request: vi.fn() }));

const product = (i: number, instance = false) =>
  ({ slug: `p${i}`, name: `P ${i}`, is_instance_level: instance }) as unknown as ProductKnowledge;

/** Fake backend: `total` rows in pages of `limit`. Like CARE 3.0, no `next` link, only `count`. */
function serve(total: number, instanceSlugs: number[] = []) {
  const rows = Array.from({ length: total }, (_, i) => product(i, instanceSlugs.includes(i)));
  vi.mocked(request).mockImplementation(async (_method, path) => {
    const q = new URL(path, "http://x").searchParams;
    const limit = Number(q.get("limit"));
    const offset = Number(q.get("offset"));
    return { count: total, results: rows.slice(offset, offset + limit) } as never;
  });
}

const offsets = () =>
  vi.mocked(request).mock.calls.map(([, path]) => new URL(path, "http://x").searchParams.get("offset"));

describe("listFacilityProducts", () => {
  beforeEach(() => vi.mocked(request).mockReset());

  it.each([
    [0, ["0"]],
    [1, ["0"]],
    [200, ["0"]],
    [201, ["0", "200"]],
    [450, ["0", "200", "400"]],
    [1000, ["0", "200", "400", "600", "800"]],
  ])("loads all %i rows across pages", async (total, expectedOffsets) => {
    serve(total);
    const progress: [number, number][] = [];
    const rows = await listFacilityProducts("fac", (loaded, count) => progress.push([loaded, count]));

    expect(rows).toHaveLength(total);
    expect(new Set(rows.map((r) => r.slug)).size).toBe(total);
    expect(offsets()).toEqual(expectedOffsets);
    expect(progress.at(-1)).toEqual([total, total]);
  });

  it("asks for this facility only, 200 per page", async () => {
    serve(5);
    await listFacilityProducts("fac-1");
    const q = new URL(vi.mocked(request).mock.calls[0][1], "http://x").searchParams;
    expect(q.get("facility")).toBe("fac-1");
    expect(q.get("limit")).toBe("200");
    expect(q.has("include_instance")).toBe(false);
  });

  it("drops instance-wide rows on any page", async () => {
    serve(450, [3, 250, 449]);
    const rows = await listFacilityProducts("fac");
    expect(rows).toHaveLength(447);
    expect(rows.some((r) => r.is_instance_level)).toBe(false);
  });

  it("stops on an empty page even if the count says there is more", async () => {
    vi.mocked(request).mockResolvedValue({ count: 5, results: [] } as never);
    await expect(listFacilityProducts("fac")).resolves.toEqual([]);
    expect(request).toHaveBeenCalledTimes(1);
  });
});
