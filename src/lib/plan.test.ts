import { describe, expect, it } from "vitest";

import type { ProductKnowledge } from "@/types/productKnowledge";

import { buildPlan } from "./plan";
import { buildRows, editSuggestion } from "./review";

const pk = (slug: string, name: string, names: ProductKnowledge["names"] = null) =>
  ({ slug, name, product_type: "medication", names }) as unknown as ProductKnowledge;

describe("buildPlan", () => {
  it("includes only ticked changed rows, with edits and alternate-name outcome", () => {
    let rows = buildRows([
      pk("a", "PCM TAB"),
      pk("b", "Paracetamol 500 mg Tablet"),
      pk("c", "INJ X", [{ name_type: "alias", name: "INJ X" }]),
      pk("d", "TAB Y"),
    ]);
    rows = editSuggestion(rows, "a", "  PCM Tablet 500 mg ");
    rows = rows.map((r) => (r.slug === "d" ? { ...r, ticked: false } : r));

    expect(buildPlan(rows)).toEqual([
      {
        slug: "a",
        oldName: "PCM TAB",
        newName: "PCM Tablet 500 mg",
        productType: "medication",
        alternateName: "added",
        trailingZeros: [],
      },
      {
        slug: "c",
        oldName: "INJ X",
        newName: "Injection X",
        productType: "medication",
        alternateName: "already_present",
        trailingZeros: [],
      },
    ]);
  });
});

describe("buildPlan warnings", () => {
  it("carries trailing-zero warnings into the plan and its CSV", async () => {
    const { planCsv } = await import("./csv");
    const plan = buildPlan(buildRows([pk("a", "WARFARIN 5.0MG TAB")]));
    expect(plan[0]).toMatchObject({ newName: "Warfarin 5.0 mg Tablet", trailingZeros: ["5.0"] });
    expect(planCsv(plan).split("\r\n")[1]).toBe(
      "a,medication,WARFARIN 5.0MG TAB,Warfarin 5.0 mg Tablet,added,trailing zero: 5.0",
    );
  });
});
