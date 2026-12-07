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
| 14 | Seed script for local messy data | Written, **not run** | `scripts/seed-messy-products.ts`. No local backend available yet. |
| 15 | Local end-to-end run (backend :9000, care_fe :4000, plug :4173, Admin → Apps) | **Blocked** | No local stack on this machine: no Postgres/Redis, no `care/.venv`, no `care_fe/node_modules`, Docker daemon not running. Needs requester go-ahead because setup writes into `~/Projects/care` (`.env`) and `~/Projects/care_fe`. |
| 16 | Acceptance criteria walk-through (§7) | Pending | Depends on step 15. |
| 17 | Requester review of rule defaults (D7–D12) | Pending | |
| 18 | Create public repo `egovhealthcare/care_product_normaliser_fe` and push | Done | D22. |
| 19 | Plan step before apply: highlighted diff column, plan view (`~ old → new`, alternate-name outcome, untouched fields), plan CSV download | Done, pushed | D23–D25. `src/lib/diff.ts`, `src/lib/plan.ts`, `src/components/DiffText.tsx`, `src/components/PlanView.tsx`. Tests: 213 passing. |

## Acceptance criteria status (handover §7)

| Criterion | Status |
|---|---|
| Builds to `dist/assets/remoteEntry.js`, loads in care_fe 3.0.5 via Admin → Apps without console errors | Build ✅ · Load in host ⏳ (step 15) |
| Sidebar item opens `/facility/<id>/normalise_product_names` | ⏳ |
| Scan returns only the facility's own entries | Logic ✅ (backend filter + client filter; staging confirms) · E2E ⏳ |
| §4.4 table + 4 invariants in unit tests; `npm test` passes | ✅ (two expectations changed per D7) |
| Duplicates flagged; >255 rows not tickable | ✅ unit-tested |
| Fac-admin apply updates ticked rows only; old name stored as `original_name` | Logic ✅ unit-tested · E2E ⏳ |
| `alternate_names=<old name>` still finds renamed product | ⏳ |
| Slug, category, code, base unit, status, definitional unchanged | Payload ✅ (minimal PUT) · E2E ⏳ |
| Row edited elsewhere is skipped as "changed since scan" | Logic ✅ unit-tested · E2E ⏳ |
| `care-nurse`: Scan works, Apply disabled with reason | UI ✅ · E2E ⏳ |
| Cancel stops new requests; report/CSV accurate | Logic ✅ unit-tested · E2E ⏳ |
| All strings in `en.json`; lint + typecheck clean | ✅ |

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
