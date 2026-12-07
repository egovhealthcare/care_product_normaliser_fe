import { describe, expect, it } from "vitest";

import { trailingZeros } from "./warnings";

describe("trailingZeros", () => {
  it.each([
    ["Warfarin 5.0 mg Tablet", ["5.0"]],
    ["Heparin 10.00 IU/mL and 1.0 mL", ["10.00", "1.0"]],
    ["Paracetamol 0.5 mg", []],
    ["Lignocaine 2% 1:80,000", []],
    ["Amoxicillin 1.05 g", []],
    ["Atropine 0.60 mg", []],
    ["Version 1.0.2", []],
  ])("%j -> %j", (name, expected) => {
    expect(trailingZeros(name)).toEqual(expected);
  });
});
