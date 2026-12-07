import {
  CANONICAL_UNITS,
  DOSAGE_FORMS,
  DOSE_FORM_PHRASE_ALIASES,
  DOSE_FORM_PHRASE_BLOCKERS,
  KEEP_LOWER,
  KEEP_UPPER,
  LOWERCASE_WORDS,
  RECASE_MIXED_CASE_NAMES,
  UNIT_ALIASES,
} from "./rules";
import { SNOMED_BASIC_DOSE_FORMS, SNOMED_PHARMACEUTICAL_DOSE_FORMS } from "./snomedDoseForms";

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const alternation = (words: string[]) =>
  [...words].sort((a, b) => b.length - a.length).map(escape).join("|");

const UNIT_ALT = alternation(Object.keys(UNIT_ALIASES));
const CANON_UNIT_ALT = alternation([...CANONICAL_UNITS]);
const FORM_ALT = alternation(Object.keys(DOSAGE_FORMS));
const KEEP_LOWER_ALT = alternation(Object.keys(KEEP_LOWER));

// Multi-word SNOMED dose-form terms (hierarchy nodes like "Oral dose form" excluded),
// keyed by lower case, plus aliases; values are the SNOMED preferred terms.
const DOSE_FORM_PHRASES = new Map<string, string>([
  ...[...SNOMED_PHARMACEUTICAL_DOSE_FORMS, ...SNOMED_BASIC_DOSE_FORMS]
    .map(([, term]) => term)
    .filter((term) => / /.test(term) && !/dose form$/.test(term))
    .map((term): [string, string] => [term.toLowerCase(), term]),
  ...Object.entries(DOSE_FORM_PHRASE_ALIASES),
]);
const PHRASE_ALT = alternation([...DOSE_FORM_PHRASES.keys()]);
const SNOMED_PHRASE_VALUES = new Map(
  [...new Set(DOSE_FORM_PHRASES.values())].map((t): [string, string] => [t.toLowerCase(), t]),
);
const SNOMED_PHRASE_ALT = alternation([...SNOMED_PHRASE_VALUES.keys()]);
// Not directly after a letter/digit, nor after a blocking word ("Enteric coated tablet").
const PHRASE_START = `(?<![\\p{L}\\d/])(?<!(?:${alternation(DOSE_FORM_PHRASE_BLOCKERS)})[ -])`;

// A unit directly after a number, optionally separated by spaces.
const UNIT_AFTER_NUMBER = new RegExp(
  `(\\d+(?:\\.\\d+)?)( *)(${UNIT_ALT})(?![\\p{L}\\d])`,
  "giu",
);
// A unit directly after "/" that itself follows a number, unit or "%".
const UNIT_AFTER_SLASH = new RegExp(
  `((?:\\d|(?<![\\p{L}])(?:${CANON_UNIT_ALT})|%)\\/)(${UNIT_ALT})(?![\\p{L}\\d])`,
  "giu",
);
const DOSAGE_FORM = new RegExp(
  `(?<![\\p{L}\\d/])(${FORM_ALT})\\.?(?![\\p{L}\\d/])`,
  "giu",
);
const DOSE_FORM_PHRASE = new RegExp(
  `${PHRASE_START}(${PHRASE_ALT})(?![\\p{L}\\d/])`,
  "giu",
);
const KEEP_LOWER_TOKEN = new RegExp(
  `(?<![\\p{L}])(${KEEP_LOWER_ALT})(?![\\p{L}])`,
  "giu",
);
// Word-ish runs that the casing step looks at; everything else is kept verbatim.
// SNOMED phrases come first so "Eye drops" is cased as one unit.
const WORD_PART = new RegExp(
  `${PHRASE_START}(?:${SNOMED_PHRASE_ALT})(?![\\p{L}\\d/])|${KEEP_LOWER_ALT}|[\\p{L}\\p{N}']+`,
  "giu",
);

const FORM_VALUES = new Set(Object.values(DOSAGE_FORMS));
const KEEP_LOWER_VALUES = new Set(Object.values(KEEP_LOWER));

const collapse = (s: string) => s.replace(/ {2,}/g, " ").trim();

function tidyWhitespace(s: string): string {
  return collapse(s.normalize("NFC").replace(/[\t\u00a0\u2007\u202f]/g, " "));
}

function tidyPunctuation(s: string): string {
  return (
    s
      .replace(/[\s.,;-]+$/, "")
      .replace(/\(\s+/g, "(")
      .replace(/\s+\)/g, ")")
      .replace(/\s+,/g, ",")
      .replace(/,(?=[\p{L}(])/gu, ", ")
      // Combination separators.
      .replace(/\s*\+\s*/g, " + ")
      .replace(/\s*\/\s*/g, "/")
  );
}

function tidyNumbers(s: string): string {
  return (
    s
      // "0. 5" -> "0.5"
      .replace(/(\d)\. (?=\d)/g, "$1.")
      // ".5" -> "0.5"
      .replace(/(^|[\s(+/])\.(?=\d)/g, "$10.")
      // "5 %" -> "5%", "5%w/v" -> "5% w/v"
      .replace(/(\d) +%/g, "$1%")
      .replace(/%(?=\p{L})/gu, "% ")
  );
}

function canonicaliseUnits(s: string): string {
  return s
    .replace(UNIT_AFTER_NUMBER, (match, num: string, space: string, unit: string) => {
      // "26G" glued to a whole number is a needle gauge, not grams.
      if (unit === "G" && space === "" && !num.includes(".")) return match;
      return `${num} ${UNIT_ALIASES[unit.toLowerCase()]}`;
    })
    .replace(
      UNIT_AFTER_SLASH,
      (_m, prefix: string, unit: string) => `${prefix}${UNIT_ALIASES[unit.toLowerCase()]}`,
    );
}

function canonicaliseForms(s: string): string {
  // Single words first ("susp" -> "Suspension"), then SNOMED phrases
  // ("Oral Suspension" -> "Oral suspension", "e/d" -> "Eye drops").
  return s
    .replace(DOSAGE_FORM, (_m, word: string) => DOSAGE_FORMS[word.toLowerCase()])
    .replace(DOSE_FORM_PHRASE, (_m, phrase: string) => DOSE_FORM_PHRASES.get(phrase.toLowerCase())!);
}

/** Fixed spelling for a word part, or null when it is a plain word. */
function fixedCase(part: string): string | null {
  const lower = part.toLowerCase();
  const phrase = SNOMED_PHRASE_VALUES.get(lower);
  if (phrase) return phrase;
  if (KEEP_LOWER_VALUES.has(lower)) return lower;
  if (CANONICAL_UNITS.has(part) || FORM_VALUES.has(part)) return part;
  if (KEEP_UPPER[lower]) return KEEP_UPPER[lower];
  if (/^\p{L}{1,2}\p{N}+$/u.test(part)) return part.toUpperCase();
  if (/\p{N}/u.test(part)) return part;
  return null;
}

const isSingleCase = (w: string) => w === w.toUpperCase() || w === w.toLowerCase();

function applyCasing(s: string): string {
  const plain = (s.match(WORD_PART) ?? []).filter((p) => fixedCase(p) === null);
  const recase = RECASE_MIXED_CASE_NAMES || plain.every(isSingleCase);

  let first = true;
  return s.replace(WORD_PART, (part) => {
    const isFirst = first;
    first = false;
    const fixed = fixedCase(part);
    if (fixed !== null) return fixed;
    if (!recase) return part;
    const lower = part.toLowerCase();
    if (!isFirst && LOWERCASE_WORDS.has(lower)) return lower;
    return lower.charAt(0).toUpperCase() + lower.slice(1);
  });
}

/**
 * Suggest a cleaned-up product name. Pure and deterministic; never reorders
 * words and never changes digits (except adding a leading zero to ".5").
 */
export function normalise(input: string): string {
  let s = tidyWhitespace(input);
  s = tidyPunctuation(s);
  s = tidyNumbers(s);
  s = canonicaliseUnits(s);
  s = canonicaliseForms(s);
  s = s.replace(KEEP_LOWER_TOKEN, (m) => m.toLowerCase());
  s = applyCasing(s);
  s = collapse(s);
  return s === "" ? input : s;
}
