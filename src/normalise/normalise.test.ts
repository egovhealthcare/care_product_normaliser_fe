import { describe, expect, it } from "vitest";

import { normalise } from "./normalise";

// Examples from the handover (§4.4). Two expectations differ from the
// handover because mixed-case names keep their casing (see docs/decisions.md).
const HANDOVER_CASES: [string, string][] = [
  ["PARACETAMOL 500MG TAB", "Paracetamol 500 mg Tablet"],
  ["  amoxicillin+clavulanic acid 625mg tabs.", "Amoxicillin + Clavulanic Acid 625 mg Tablet"],
  ["ORS powder 21.8GM", "ORS Powder 21.8 g"],
  ["Cotton  roll 500 GMS", "Cotton roll 500 g"],
  ["Paracetamol 250mg / 5ml syp", "Paracetamol 250 mg/5 mL Syrup"],
  ["Inj. Ceftriaxone 1gm", "INJ Ceftriaxone 1 g"],
  ["vitamin b12 1000MCG inj", "Vitamin B12 1000 mcg INJ"],
  ["Povidone iodine 5 % oint.", "Povidone iodine 5% Ointment"],
  ["Paracetamol 500 mg Tablet", "Paracetamol 500 mg Tablet"],
];

// Real names from HMIS staging (read-only sample, 2026-12-07).
const STAGING_CASES: [string, string][] = [
  ["INJ CEFTRIXAONE 1000 MG", "INJ Ceftrixaone 1000 mg"],
  ["Inj Paracetamol 150 mg/mL", "INJ Paracetamol 150 mg/mL"],
  ["inj. heparin 5000 iu", "INJ Heparin 5000 IU"],
  ["TAB PANTOPRAZOLE 40 MG", "Tablet Pantoprazole 40 mg"],
  ["TAB TRAMADOL + PCM", "Tablet Tramadol + PCM"],
  ["INJ ETOMIDATE EMULSION 2MG/ML", "INJ Etomidate Emulsion 2 mg/mL"],
  ["Erythropoietin Injection 10000 Iu/Ml", "Erythropoietin Injection 10000 IU/mL"],
  ["Xylometazoline Nasal Drops 0. 1 %", "Xylometazoline Nasal drops 0.1%"],
  ["Ketoconazole Cream 1 % w/w 15 gm", "Ketoconazole Cream 1% w/w 15 g"],
  ["MOXIFLOXACIN EYE OINTMENT 0.5 %W/W 5GM", "Moxifloxacin Eye ointment 0.5% w/w 5 g"],
  ["Gamma Benzene Hexa Cloride Lotion 1% W/V,", "Gamma Benzene Hexa Cloride Lotion 1% w/v"],
  [
    "Terbutaline Sulphate + Bromhexine + Guaifenesin SYR 1.25 mg + 60 ml",
    "Terbutaline Sulphate + Bromhexine + Guaifenesin Syrup 1.25 mg + 60 mL",
  ],
  ["Cap Omeprazole 20 mg +Domperidone 10 mg", "Capsule Omeprazole 20 mg + Domperidone 10 mg"],
  ["L-Asparaginase Powder for Injection 5000 IU.", "L-Asparaginase Powder for Injection 5000 IU"],
  [
    "PREDNISOLONE SODIUM PHOSPHATE ORAL DROPS 15mg/5ml",
    "Prednisolone Sodium Phosphate Oral drops 15 mg/5 mL",
  ],
  ["n-acetylcysteine tablet 600 mg", "N-Acetylcysteine Tablet 600 mg"],
  ["Atropine Injection 0.6 milligram", "Atropine Injection 0.6 mg"],
  [
    "Phenytoin Sodium Syrup 25mg/5ml 60ml Bottle(25 Mg/ 5Ml)",
    "Phenytoin Sodium Syrup 25 mg/5 mL 60 mL Bottle(25 mg/5 mL)",
  ],
  [
    "AMOXYCILLIN&POTASSIUM CLAVULANATE DRY SYR 457MG/5ML (5.4G/30ML)",
    "Amoxycillin&Potassium Clavulanate Dry Syrup 457 mg/5 mL (5.4 g/30 mL)",
  ],
  [
    "Lignocaine + Adrenaline Dental Cartridge 2 % + 1:80,000",
    "Lignocaine + Adrenaline Dental Cartridge 2% + 1:80,000",
  ],
  ["Glycopyrrolate  Injection 0.2 mg/ml", "Glycopyrrolate Injection 0.2 mg/mL"],
  ["FOLEYS 'S CATHERATER 12 FG", "Foleys 's Catherater 12 FG"],
  // Left alone: needle gauge, Latin binomials, homeopathic potency.
  [
    "Sterile Hypodermic Needles 26G 1/2 Inch Needle 1x1",
    "Sterile Hypodermic Needles 26G 1/2 Inch Needle 1x1",
  ],
  ["Arnica montana Q (Mother Tincture)", "Arnica montana Q (Mother Tincture)"],
  ["Silicea 1M", "Silicea 1M"],
];

// SNOMED CT dose forms (real staging names). Spelled-out SNOMED phrases get the
// SNOMED preferred term; variants map via DOSE_FORM_PHRASE_ALIASES.
const SNOMED_CASES: [string, string][] = [
  ["E/D MOXIFLOXACIN", "Eye drops Moxifloxacin"],
  ["Moxifloxacin eyedrops 0.5% w/v", "Moxifloxacin Eye drops 0.5% w/v"],
  ["Carboxymethyl Cellulose Eye Drops 0.5%", "Carboxymethyl Cellulose Eye drops 0.5%"],
  ["Boro-Spirit ear drop", "Boro-Spirit Ear drops"],
  ["Normal Saline Nasal Drop", "Normal Saline Nasal drops"],
  ["OXYMETAZOLINE NASAL DROP ADULT 0.05%", "Oxymetazoline Nasal drops Adult 0.05%"],
  ["Albendazole 200 mg/5 ml Oral Suspension", "Albendazole 200 mg/5 mL Oral suspension"],
  ["Paracetamol oral susp 125mg/5ml", "Paracetamol Oral suspension 125 mg/5 mL"],
  ["Baclofen 5 mg/5 ml Oral Solution", "Baclofen 5 mg/5 mL Oral solution"],
  ["ATROPINE SULPHATE EYE OINTMENT 1%", "Atropine Sulphate Eye ointment 1%"],
  ["Budesonide Nasal Spray 100 mcg/dose", "Budesonide Nasal spray 100 mcg/dose"],
  ["Amoxicillin Powder for Oral Suspension 125 mg", "Amoxicillin Powder for oral suspension 125 mg"],
  ["Ceftriaxone Powder for Solution for Injection 1g", "Ceftriaxone Powder for solution for injection 1 g"],
  ["Metformin Prolonged-Release Oral Tablet 500mg", "Metformin Prolonged-release oral tablet 500 mg"],
  ["Olanzapine Film coated Tablet 10 mg", "Olanzapine Film-coated tablet 10 mg"],
  // Left alone: no SNOMED phrase, a blocked longer form, or words outside the maps.
  ["Acetylsalicylic acid Enteric coated Tablet 75 mg", "Acetylsalicylic acid Enteric coated Tablet 75 mg"],
  ["Cholecalciferol 400 IU Drop", "Cholecalciferol 400 IU Drop"],
  ["Calamine Lotion", "Calamine Lotion"],
  ["Aciclovir Intravenous Infusion 250 mg", "Aciclovir Intravenous Infusion 250 mg"],
];

const EDGE_CASES: [string, string][] = [
  ["paracetamol .5mg", "Paracetamol 0.5 mg"],
  ["co-trimoxazole tab", "Co-Trimoxazole Tablet"],
  ["IRON AND FOLIC ACID TAB", "Iron and Folic Acid Tablet"],
  ["VITAMIN D3 60000 IU CAP", "Vitamin D3 60000 IU Capsule"],
  ["AMBROXOL HCL SYP", "Ambroxol HCl Syrup"],
  ["Insulin 40 IU/ML 10cc vial", "Insulin 40 IU/mL 10 mL vial"],
  ["Warfarin 5.0MG tab", "Warfarin 5.0 mg Tablet"],
  ["...", "..."],
  ["   ", "   "],
];

const ALL = [...HANDOVER_CASES, ...STAGING_CASES, ...SNOMED_CASES, ...EDGE_CASES];
const digits = (s: string) => s.replace(/\D/g, "");
const words = (s: string) => Array.from(s.toLowerCase().matchAll(/[a-z]{4,}/g), (m) => m[0]);

describe("normalise", () => {
  describe.each([
    ["handover", HANDOVER_CASES],
    ["staging", STAGING_CASES],
    ["snomed", SNOMED_CASES],
    ["edge", EDGE_CASES],
  ])("%s examples", (_label, cases) => {
    it.each(cases)("%j -> %j", (input, expected) => {
      expect(normalise(input)).toBe(expected);
    });
  });

  describe("invariants", () => {
    it.each(ALL.map(([input]) => [input]))("is idempotent: %j", (input) => {
      const once = normalise(input);
      expect(normalise(once)).toBe(once);
    });

    it.each(ALL.map(([input]) => [input]))("is never empty: %j", (input) => {
      expect(normalise(input)).not.toBe("");
    });

    it.each(ALL.map(([input]) => [input]))("keeps digits: %j", (input) => {
      // The only allowed change is a leading zero added to ".5".
      const fixedInput = input.replace(/(^|[\s(+/])\.(?=\d)/g, "$10.");
      expect(digits(normalise(input))).toBe(digits(fixedInput));
    });

    it.each(ALL.map(([input]) => [input]))("keeps word order: %j", (input) => {
      // Long words that are not rewritten abbreviations appear in the same order.
      const out = words(normalise(input));
      const kept = words(input).filter((w) => out.includes(w));
      expect(out.filter((w) => kept.includes(w))).toEqual(kept);
    });
  });
});
