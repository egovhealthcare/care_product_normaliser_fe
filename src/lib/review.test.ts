import { describe, expect, it } from "vitest";

import type { ProductKnowledge } from "@/types/productKnowledge";

import { buildRows, editSuggestion } from "./review";

const pk = (slug: string, name: string, product_type = "medication") =>
  ({ slug, name, product_type, names: null }) as unknown as ProductKnowledge;

describe("buildRows", () => {
  it("sets status, ticks changed rows and flags duplicates", () => {
    const rows = buildRows([
      pk("a", "PARACETAMOL 500MG TAB"),
      pk("b", "Paracetamol 500 mg Tablet"),
      pk("c", "Paracetamol 500 mg Tablet", "consumable"),
      pk("d", "X".repeat(252) + " 5mg"),
    ]);
    expect(rows.map((r) => [r.status, r.ticked, r.duplicate])).toEqual([
      ["changed", true, true],
      ["no_change", false, true],
      ["no_change", false, false],
      ["too_long", false, false],
    ]);
    expect(rows[3].suggestedName).toBe(rows[3].originalName);
  });
});

describe("editSuggestion", () => {
  it("revalidates and recomputes duplicate flags", () => {
    let rows = buildRows([pk("a", "TAB A"), pk("b", "Tablet B")]);
    rows = editSuggestion(rows, "a", "Tablet B");
    expect(rows[0]).toMatchObject({ status: "changed", ticked: true, duplicate: true });
    rows = editSuggestion(rows, "a", "  ");
    expect(rows[0]).toMatchObject({ status: "empty", ticked: false, duplicate: false });
    rows = editSuggestion(rows, "a", "TAB A");
    expect(rows[0]).toMatchObject({ status: "no_change", ticked: false });
    rows = editSuggestion(rows, "a", "Tablet A");
    expect(rows[0]).toMatchObject({ status: "changed", ticked: true });
  });
});

describe("buildRows for read-only users", () => {
  it("does not pre-select changed rows", () => {
    const rows = buildRows([pk("a", "PARACETAMOL 500MG TAB")], false);
    expect(rows[0]).toMatchObject({ status: "changed", ticked: false });
  });
});

describe("trailing-zero warning", () => {
  it("flags the suggestion and follows edits", () => {
    let rows = buildRows([pk("a", "WARFARIN 5.0MG TAB")]);
    expect(rows[0].trailingZeros).toEqual(["5.0"]);
    rows = editSuggestion(rows, "a", "Warfarin 5 mg Tablet");
    expect(rows[0].trailingZeros).toEqual([]);
    expect(rows[0].status).toBe("changed");
  });
});
