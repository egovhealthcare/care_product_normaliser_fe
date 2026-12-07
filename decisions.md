# Decisions

Log of decisions for `care_product_normaliser_fe`. Newest last. Each entry: what, why, who, status.

| # | Date | Decision | Why | By | Status |
|---|---|---|---|---|---|
| D1 | 2026-12-07 | Frontend-only CARE plug; no backend changes. | Handover §1–2. | Handover | Decided |
| D2 | 2026-12-07 | Target care_fe **3.0.x** (Raviger, `@originjs/vite-plugin-federation`). Nav item `url` has no leading slash. | Handover §3.1; confirmed in `care_fe` 3.0.5 `facility-nav.tsx` (`${baseUrl}/${l.url}`). | Handover | Decided |
| D3 | 2026-12-07 | Scope = selected facility's own entries only; instance-wide entries excluded. | Confirmed by requester. Staging check: facility-scoped list calls returned 0 instance-level rows (backend filters `facility=<id>` without `include_instance`). Client-side `is_instance_level` filter kept as a safety net. | Requester | Decided |
| D4 | 2026-12-07 | Never reorder words. | Confirmed by requester. | Requester | Decided |
| D5 | 2026-12-07 | Slug `care_product_normaliser_fe` (also the i18n namespace). Repo stays local in `~/Projects/care_product_normaliser`; no GitHub repo, no push. | Confirmed by requester. | Requester | Decided |
| D6 | 2026-12-07 | Tune rules with a **read-only** sample of HMIS staging (`api.staging.ohc.network`) instead of hand-picked names. GET requests only, using the requester's own short-lived token. Raw data kept in the session scratchpad, not in the repo; token deleted after use. | Requester asked for it instead of supplying names. This overrides the handover's "never call staging" guardrail for reads only. | Requester | Done |
| D7 | 2026-12-07 | **Mixed-case names keep their casing.** Full re-casing (Title Case, lower-case small words) only applies when every ordinary word is all upper or all lower case. Units, dosage forms and the fixed-case lists apply always. Toggle: `RECASE_MIXED_CASE_NAMES` in `rules.ts`. | 3,420 of 3,629 unique staging names are already mixed case. Title-casing them would break Latin binomials (`Arnica montana`, `Thuja occidentalis`, about 65 names) and churn thousands of rows for no clinical benefit. Changes two handover examples: `Cotton  roll 500 GMS` → `Cotton roll 500 g`, `Povidone iodine 5 % oint.` → `Povidone iodine 5% Ointment`. | Agent | Default, confirm with requester |
| D8 | 2026-12-07 | Rule additions from staging data: units `milligram(s)`→mg, `microgram(s)`→mcg, `millilit(er/re)(s)`→ml, `kgs`→kg, `cm`, `mm`. A unit right after `/` is canonicalised (`Mg/Ml` → `mg/ml`). `0. 5` → `0.5`. `5%w/v` → `5% w/v`. `w/v`, `w/w`, `v/v` always lower case. Tidy `( x )` → `(x)` and ` ,x` → `, x`. KEEP_UPPER adds `NFI, PCM, ECG, CFU, FG`, plus `Fr`. Lower-case words add `per, as`. | Each pattern seen in staging: 72 spelled-out units, 173 `Mg`/`Ml`-style title-cased units, 34 `0. 5` decimals, 81 `w/v`-style tokens. | Agent | Default, tune with requester |
| D9 | 2026-12-07 | Upper-case `G` glued to a whole number (`26G`) is left alone (needle gauge). `5.4G` and `500 G` still become grams. | 16 staging consumables use `18G`–`26G` gauges. | Agent | Default |
| D10 | 2026-12-07 | Letters+digits upper-casing limited to 1–2 letters (`b12`→`B12`, `d3`→`D3`, `n95`→`N95`). | Avoids upper-casing glued junk like `heparin25000`. | Agent | Default |
| D11 | 2026-12-07 | Digit invariant allows exactly one exception: a leading zero added to `.5` → `0.5`. | Handover §4.4 asks for both "add leading zero" and "digits unchanged"; they conflict. Staging has 0 such names. | Agent | Decided |
| D12 | 2026-12-07 | Spelled-out `per milliliter` is left as is (only `milligram` after a number becomes `mg`). | Turning `per milliliter` into `/ml` rewrites words, which is beyond cosmetic. | Agent | Default, revisit |
| D13 | 2026-12-07 | Hand-built scaffold modelled on `care_scribe_fe` / `care_abdm_fe` instead of `npx create-care-mfe-plug`. | Fewer moving parts. The handover allows either. Same build conventions: `dist/assets/remoteEntry.js`, ESM, `cssCodeSplit: false`, CORS preview. | Agent | Decided |
| D14 | 2026-12-07 | **Pin Vite 7** (not 8) with `@originjs/vite-plugin-federation` 1.4.1. | Under Vite 8 (rolldown) the federation plugin leaves its CSS placeholder unreplaced (`__v__css__/abs/path`). The remote entry then calls `.forEach` on a string, which would crash manifest loading and leak a local path. Vite 7 emits `["style-*.css"]` correctly. | Agent | Decided |
| D15 | 2026-12-07 | Plug CSS = Tailwind v4 **utilities only**, theme `reference inline`, no preflight. | The host already ships preflight. Inline theme values mean the plug never redefines host CSS variables. Verified: 0 `--color-*` declarations in the built CSS. | Agent | Decided |
| D16 | 2026-12-07 | No TanStack Query and no Raviger inside the plug; plain `fetch` + React state. Federation `shared`: `react`, `react-dom`, `react-i18next`. | Single page, simple flows; avoids needing our own `QueryClientProvider`. | Agent | Decided |
| D17 | 2026-12-07 | Inline edits commit on blur or Enter (Escape reverts), not on every keystroke. | Duplicate flags are recomputed across all rows per commit; keystroke-level recompute is wasteful on 1,000+ rows. | Agent | Decided |
| D18 | 2026-12-07 | The table renders 200 rows at a time with "Show more". | Staging facilities have up to 1,026 products. | Agent | Decided |
| D19 | 2026-12-07 | Rows never started because of Cancel or session expiry are reported as `cancelled` ("Not started") in the UI and CSV. | Acceptance: "report and CSV reflect exactly what happened". | Agent | Decided |
| D20 | 2026-12-07 | Added an `empty` row status (edited to blank): not tickable. | Handover §4.3 asks to validate non-empty edits. | Agent | Decided |
| D21 | 2026-12-07 | Seed script refuses any non-localhost `--api`. | Handover §6/§9: local backend only. | Agent | Decided |
| D22 | 2026-12-07 | Public GitHub repo `egovhealthcare/care_product_normaliser_fe`; initial code pushed to `main`. Staging superuser username removed from this file first. | Requester asked for a new public repo in egovhealthcare (supersedes "local only" in D5). | Requester | Done |
| D23 | 2026-12-07 | Terraform-style **plan step** replaces the count-only confirm dialog. Apply runs the frozen plan snapshot, not the editable review rows. Shows `~ old → new`, the exact `name` change, the alternate-name outcome, a summary (`N to rename, M alternate names to add, 0 to delete`) and which fields are untouched. | Requester wants to see the exact changes before applying, like `terraform plan`. | Requester | Decided |
| D24 | 2026-12-07 | Token-level diff (LCS over letter/digit/space/punctuation tokens) with `<del>`/`<ins>` highlighting, shown in a new "Changes" column and in the plan. Screen-reader prefixes "removed:"/"added:". | Character-level diffs are noisy for case changes; token-level reads like `500~~MG~~ mg`. | Agent | Decided |
| D25 | 2026-12-07 | "Download plan (CSV)" before applying: `slug, product_type, old_name, new_name, alternate_name` (`added`/`already_present`/`dropped`). The plan and the apply loop share `namesAfterRename()`, so the plan's alternate-name outcome matches what apply sends (apply recomputes it from a fresh read). | Lets someone else review the plan before it runs. | Requester | Decided |

## Staging analysis summary (D6)

Read-only, 2026-12-07, HMIS staging, using the requester's own session.

- 135 facilities. 41 have product knowledge. 14,058 facility-owned rows, 729 instance-wide rows, 3,629 unique names.
- Product types: medication 14,410, consumable 288, nutritional_product 89 (incl. instance rows).
- Casing: 3,420 mixed, 191 ALL UPPER, 18 all lower.
- Mess found: 259 glued number+unit, 123 double spaces, 32 trailing junk, 60 `+` without spaces, 45 spaced `/`, 29 spaced `%`, 34 `0. 5` decimals, 254 `INJ/TAB/SYR/CAP` abbreviations.
- Existing alternate names: only 4 rows use `names`. Longest name 238 chars. Max `names_cache` length 239, so no cache-limit risk.
- With the current rules: 1,148 of 3,629 unique names change (4,349 of 14,058 facility rows). Idempotent on all names. Digits unchanged on all names. 0 suggestions over 255 chars.
- Possible-duplicate groups (same facility, product type, normalised name): 571 before normalising (case-insensitive exact), 659 after. Expect many duplicate flags.
- Out of scope but visible: spelling mistakes (`CEFTRIXAONE`, `POTTASIUM`, `Onitment`), brand names (`Dolo 650`), and junk rows (`woiwioewfjioefj`).
