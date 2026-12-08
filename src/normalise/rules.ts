// Tunable data for the name normaliser. Logic lives in normalise.ts; edit the
// lists here to change behaviour. All keys are lower case.

/**
 * Unit spellings mapped to their canonical form. A unit is only recognised
 * directly after a number ("500mg", "500 MG") or directly after a "/" that
 * follows a unit or number ("mg/Ml").
 */
export const UNIT_ALIASES: Record<string, string> = {
  mg: "mg",
  milligram: "mg",
  milligrams: "mg",
  mcg: "mcg",
  "µg": "mcg",
  ug: "mcg",
  microgram: "mcg",
  micrograms: "mcg",
  g: "g",
  gm: "g",
  gms: "g",
  gram: "g",
  grams: "g",
  kg: "kg",
  kgs: "kg",
  // UCUM spelling; ISMP: use mL, never cc.
  ml: "mL",
  cc: "mL",
  milliliter: "mL",
  milliliters: "mL",
  millilitre: "mL",
  millilitres: "mL",
  l: "L",
  ltr: "L",
  litre: "L",
  liter: "L",
  litres: "L",
  liters: "L",
  iu: "IU",
  cm: "cm",
  mm: "mm",
};

/** Canonical unit spellings; the casing step leaves these untouched. */
export const CANONICAL_UNITS = new Set(Object.values(UNIT_ALIASES));

/**
 * Dosage-form words, matched as whole words with an optional trailing dot.
 * Replaced in place; never moved.
 */
export const DOSAGE_FORMS: Record<string, string> = {
  tab: "Tablet",
  tabs: "Tablet",
  tablet: "Tablet",
  tablets: "Tablet",
  cap: "Capsule",
  caps: "Capsule",
  capsule: "Capsule",
  capsules: "Capsule",
  // Requester: keep the INJ abbreviation (no clinical reason to expand it; D44).
  inj: "INJ",
  injection: "Injection",
  syp: "Syrup",
  syr: "Syrup",
  syrup: "Syrup",
  susp: "Suspension",
  oint: "Ointment",
  ointment: "Ointment",
  crm: "Cream",
  gtt: "Drops",
  drops: "Drops",
  sol: "Solution",
  soln: "Solution",
  pwd: "Powder",
  powd: "Powder",
  powder: "Powder",
};

/**
 * Dosage-form targets above that are not SNOMED CT basic dose forms. SNOMED has
 * no route-free "Injection" or "Drops"; it only has qualified forms such as
 * "Solution for injection" or "Eye drops", which an abbreviation can't tell us.
 */
export const NON_SNOMED_DOSAGE_FORMS = new Set(["Injection", "INJ", "Drops"]);

/**
 * Common variants of multi-word SNOMED CT dose forms, mapped to the SNOMED
 * preferred term. Any SNOMED dose-form phrase already spelled out in a name
 * (e.g. "Oral Suspension", "EYE OINTMENT") is rewritten to the SNOMED term
 * automatically; these aliases only cover spellings SNOMED doesn't use.
 */
export const DOSE_FORM_PHRASE_ALIASES: Record<string, string> = {
  "e/d": "Eye drops",
  "eye drop": "Eye drops",
  eyedrop: "Eye drops",
  eyedrops: "Eye drops",
  "ear drop": "Ear drops",
  "nasal drop": "Nasal drops",
  "nose drop": "Nasal drops",
  "nose drops": "Nasal drops",
  "oral drop": "Oral drops",
  "film coated tablet": "Film-coated tablet",
};

/**
 * Words that, right before a SNOMED phrase, mean the name describes a longer
 * form SNOMED words differently ("Enteric coated tablet" is SNOMED's
 * "Gastro-resistant oral tablet"). The phrase is then left untouched.
 */
export const DOSE_FORM_PHRASE_BLOCKERS = ["enteric", "sugar"];

/** Words always written in a fixed (mostly upper) case. */
export const KEEP_UPPER: Record<string, string> = {
  ors: "ORS",
  iv: "IV",
  im: "IM",
  sc: "SC",
  sr: "SR",
  xr: "XR",
  er: "ER",
  cr: "CR",
  mr: "MR",
  ds: "DS",
  ip: "IP",
  bp: "BP",
  usp: "USP",
  hcl: "HCl",
  nfi: "NFI",
  pcm: "PCM",
  ecg: "ECG",
  cfu: "CFU",
  fg: "FG",
  fr: "Fr",
};

/** Whole tokens always written in lower case (concentration notation). */
export const KEEP_LOWER: Record<string, string> = {
  "w/v": "w/v",
  "w/w": "w/w",
  "v/v": "v/v",
};

/** Lower case unless first word. Only applied when a name is being re-cased. */
export const LOWERCASE_WORDS = new Set(["and", "of", "in", "with", "for", "per", "as"]);

/**
 * When false, names that already use mixed case ("Arnica montana Q",
 * "Povidone iodine") keep their casing; only units, dosage forms and the
 * fixed-case lists above are touched. Names written entirely in upper or
 * lower case are always re-cased.
 */
export const RECASE_MIXED_CASE_NAMES = false;

/**
 * Trailing zero after a decimal point ("5.0 mg", "10.00"): ISMP error-prone
 * dose designation (can be misread as 50). Flagged for review, never auto-fixed,
 * because fixing would change digits.
 */
export const TRAILING_ZERO = /(?<![\d.])\d+\.0+(?![\d.])/g;

/** Max length of `ProductKnowledge.name` in the backend. */
export const MAX_NAME_LENGTH = 255;
