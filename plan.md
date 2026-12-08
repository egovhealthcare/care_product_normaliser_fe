# Plan

Build plan for `care_product_normaliser_fe` (v1), from the handover dated 2026-12-07. Status as of 2026-12-07.

## Steps

| # | Step | Status | Notes |
|---|---|---|---|
| 1 | Answer the handover's open questions | Done | Word order kept, instance-wide excluded, slug/local repo confirmed. Real names came from staging (D6). |
| 2 | Read-only staging analysis to tune rules | Done | Summary in `decisions.md`. |
| 3 | Scaffold repo: Vite 7, React 19, TS, Tailwind 4, federation, Vitest, ESLint | Done | D13–D16. Pushed to GitHub (D22). |
| 4 | `normalise/` pure function + `rules.ts` | Done | §4.4 pipeline plus staging-driven additions (D7–D12). |
| 5 | Unit tests: handover table, 23 staging names, edge cases, 4 invariants | Done | `npm test`: 213 passing (incl. diff + plan). |
| 6 | API client + product knowledge endpoints | Done | `src/api/`. Token read per request. Error kinds mapped. |
| 7 | Review model (status, duplicates, edits) + tests | Done | `src/lib/review.ts`. |
| 8 | Apply loop (4 workers, fresh GET, minimal PUT, cancel) + tests | Done | `src/lib/apply.ts`. |
| 9 | CSV report | Done | `src/lib/csv.ts`. Columns `slug, old_name, new_name, result, message`. |
| 10 | UI: page, review table, progress, notices, `beforeunload` (confirm dialog replaced by plan step, D23) | Done | `src/pages/NormalisePage.tsx`, `src/components/`. |
| 11 | i18n: all strings in `public/locale/en.json` | Done | Namespace `care_product_normaliser_fe`. |
| 12 | Manifest: route + facility nav item | Done | `/facility/:facilityId/normalise_product_names`. |
| 13 | Build to `dist/assets/remoteEntry.js`; lint + typecheck clean | Done | Verified CSS is linked by the remote entry. |
| 14 | Seed script for local messy data | Done | Ran against the local backend: 30 messy rows + 1 instance-wide + 1 other-facility row. |
| 15 | Local end-to-end run (backend :9000, care_fe :4000, plug :4173) | Done | D26–D27. Setup steps in `e2e/README.md`. |
| 16 | Acceptance criteria walk-through (§7) | Done | Playwright: main flow 33/33, cancel 7/7. Fixed 3 issues found (D28–D30). |
| 17 | Requester review of rule defaults (D7–D12) | Pending | |
| 18 | Create public repo `egovhealthcare/care_product_normaliser_fe` and push | Done | D22. |
| 19 | Plan step before apply: highlighted diff column, plan view (`~ old → new`, alternate-name outcome, untouched fields), plan CSV download | Done, pushed | D23–D25. `src/lib/diff.ts`, `src/lib/plan.ts`, `src/components/DiffText.tsx`, `src/components/PlanView.tsx`. Tests: 213 passing. |
| 20 | E2E fixes (preload 404s, read-only pre-selection, visible whitespace diff) + `e2e/` scripts | Done, pushed | D28–D32. Unit tests: 214 passing. |
| 21 | Standards-based rules, batch 1: `mL`, `cc` → `mL`, trailing-zero warning | Done, pushed | D33–D35. Unit tests: 233 passing. Checked in the local stack (flag, filter, plan line, 0 console errors). Full E2E not re-run. |
| 22 | SNOMED CT dose forms: generated term list, phrase rewrite + aliases, SNOMED-validated abbreviation targets | Done, pushed | D36–D39. Sentence case confirmed. Unit tests: 350 passing. Staging: 1,579 unique names change (was 1,540), invariants hold. Full E2E not re-run. |
| 23 | README: how it works, add to a new instance, use, undo, troubleshooting; `public/_headers` for CORS | Done, pushed | D40–D41. Sub-path install with `localPath` verified against the local stack. |
| 24 | Hotfix: scope all plug CSS under `.care-pn-root` (it broke the staging login page) | Done, pushed (`181e758`), live | D42. Lint, typecheck, 350 unit tests pass. Built CSS has no unscoped selectors. Staging login renders with the fixed build swapped in. |
| 25 | Isolation hardening: no global `@property`, postbuild CSS check, `e2e/isolation.mjs`, CI | Done, pushed (`7b5d062`), live | D43. Lint, typecheck, 350 unit tests pass. Isolation check: old build fails (58 diffs), new and live pass on the staging login. |
| 26 | Keep `INJ` (no longer expanded to `Injection`) | Done, pushed | D44. 362 unit tests, lint, typecheck pass. Staging sample: 1,577 unique names change. |
| 27 | Fix scan stopping at 200 products (page by `count`); paging unit tests; multi-batch e2e (`e2e/bulk.mjs`, `seed --bulk`) | Done, pushed | D45. 371 unit tests, lint, typecheck pass. Local e2e: 1,501 products / 8 pages / 477 renames, 14/14. |

## Acceptance criteria status (handover §7)

Verified 2026-12-07 with `e2e/run.mjs` (33/33) and `e2e/cancel.mjs` (7/7) against care_fe 3.0.5 and backend `3.0` (`addaf5b`).

| Criterion | Status |
|---|---|
| Builds to `dist/assets/remoteEntry.js`, loads in care_fe 3.0.5 via plug config without console errors | ✅ (after D28) |
| Sidebar item opens `/facility/<id>/normalise_product_names` | ✅ |
| Scan returns only the facility's own entries | ✅ 30 = API count; instance-wide and other-facility seed rows absent |
| §4.4 table + 4 invariants in unit tests; `npm test` passes | ✅ 350 tests (two expectations changed per D7) |
| Duplicates flagged; >255 rows not tickable | ✅ |
| Fac-admin apply updates ticked rows only; old name stored as `original_name` | ✅ 24 updated, unticked row untouched, no rows outside the plan changed |
| `alternate_names=<old name>` still finds renamed product | ✅ every updated row |
| Slug, category, code, base unit, status, definitional unchanged | ✅ before/after GET comparison |
| Row edited elsewhere is skipped as "changed since scan" | ✅ |
| `care-nurse`: Scan works, Apply disabled with reason | ✅ ("Preview only" notice, nothing pre-selected) |
| Cancel stops new requests; report/CSV accurate | ✅ 0 new rows after Cancel; 8 updated + 22 not started = 30; backend changed exactly 8 |
| All strings in `en.json`; lint + typecheck clean | ✅ |

Not covered by automation: the `beforeunload` warning (browsers suppress it in headless runs), and registering through the Admin → Apps form by hand (the test uses the same API endpoint instead, D27).

## How to run

```bash
npm install
npm test             # unit tests
npm run lint && npm run typecheck
npm run start        # build + preview on :4173 → http://localhost:4173/assets/remoteEntry.js
npm run seed -- --facility <uuid> --other-facility <uuid>   # local backend only
```

Register in CARE: Admin → Apps → Add, slug `care_product_normaliser_fe`, meta
`{"url": "http://localhost:4173/assets/remoteEntry.js", "name": "care_product_normaliser_fe"}`.
