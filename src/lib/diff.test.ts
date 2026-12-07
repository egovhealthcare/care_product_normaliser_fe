import { describe, expect, it } from "vitest";

import { diffNames, type DiffPart } from "./diff";

const side = (parts: DiffPart[], skip: DiffPart["type"]) =>
  parts.filter((p) => p.type !== skip).map((p) => p.text).join("");

describe("diffNames", () => {
  it("marks unit and case changes", () => {
    expect(diffNames("PCM 500MG", "PCM 500 mg")).toEqual([
      { type: "equal", text: "PCM 500" },
      { type: "removed", text: "MG" },
      { type: "added", text: " mg" },
    ]);
  });

  it("returns a single equal part for identical names", () => {
    expect(diffNames("Paracetamol 500 mg", "Paracetamol 500 mg")).toEqual([
      { type: "equal", text: "Paracetamol 500 mg" },
    ]);
  });

  it.each([
    ["PARACETAMOL 500MG TAB", "Paracetamol 500 mg Tablet"],
    ["  amoxicillin+clavulanic acid 625mg tabs.", "Amoxicillin + Clavulanic Acid 625 mg Tablet"],
    ["", "New"],
    ["Old", ""],
  ])("rebuilds both names from the parts: %j", (before, after) => {
    const parts = diffNames(before, after);
    expect(side(parts, "added")).toBe(before);
    expect(side(parts, "removed")).toBe(after);
  });
});
