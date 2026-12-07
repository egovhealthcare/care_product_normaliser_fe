import { describe, expect, it } from "vitest";

import { DOSAGE_FORMS, DOSE_FORM_PHRASE_ALIASES, NON_SNOMED_DOSAGE_FORMS } from "./rules";
import { SNOMED_BASIC_DOSE_FORMS, SNOMED_PHARMACEUTICAL_DOSE_FORMS } from "./snomedDoseForms";

const basic = new Set(SNOMED_BASIC_DOSE_FORMS.map(([, term]) => term));
const all = new Set([...basic, ...SNOMED_PHARMACEUTICAL_DOSE_FORMS.map(([, term]) => term)]);

describe("dose-form targets are SNOMED CT terms", () => {
  it.each([...new Set(Object.values(DOSAGE_FORMS))])(
    "abbreviation target %j is a SNOMED basic dose form (or a listed exception)",
    (term) => {
      expect(basic.has(term) || NON_SNOMED_DOSAGE_FORMS.has(term)).toBe(true);
    },
  );

  it.each([...NON_SNOMED_DOSAGE_FORMS])("exception %j really is not a basic dose form", (term) => {
    expect(basic.has(term)).toBe(false);
  });

  it.each(Object.entries(DOSE_FORM_PHRASE_ALIASES))("alias %j -> %j is a SNOMED term", (_alias, term) => {
    expect(all.has(term)).toBe(true);
  });
});
