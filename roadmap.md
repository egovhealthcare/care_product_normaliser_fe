# Roadmap

## v1 — review and rename (in progress)

- [x] Normaliser with tunable rules, tuned on a read-only staging sample
- [x] Review table: edit, tick, filter, search, duplicate flags
- [x] Safe apply: fresh read, minimal PUT, old name kept as `original_name`, 4 workers, cancel
- [x] Report + CSV
- [x] Terraform-style plan before apply: highlighted diff, plan view, plan CSV
- [ ] Local end-to-end verification against care_fe 3.0.5 + local backend (blocked: no local stack, see plan step 15)
- [ ] Requester sign-off on rule defaults (`decisions.md` D7–D12)

## v1.x — after first use

- [x] GitHub repo: `egovhealthcare/care_product_normaliser_fe` (public)
- Decide on hosting (GitHub Pages / Cloudflare Pages / `*.ohc.network`, all allowed by the GCP CSP). Ask before publishing.
- Enable per environment through Admin → Apps (`REACT_ENABLED_APPS` is empty in deploy-states).
- Tune rules from the first real run's CSV. Candidates seen in staging:
  - `per milliliter` → `/ml` (D12)
  - `drop` vs `drops`, `e/d` → `Eye Drops`
  - Don't treat `cap` as Capsule for consumables (surgical caps). Needs `product_type` passed to `normalise`.
  - Dosage-form words used as plain words in mixed-case names (`with injection port` → `with Injection port`)
- Option to hide `no_change` rows by default on large facilities.

## Later (out of v1 scope)

- Undo: restore a name from its `original_name` alternate name.
- Merge duplicates (needs backend support: stock, requests and administrations link by FK).
- Optional fixed word order (`Name Strength Form`).
- Spelling correction / matching to a drug master (e.g. `CEFTRIXAONE`, `POTTASIUM`).
- Instance-wide products (superuser only).
- Normalise new entries at creation time (backend hook or form helper).
- Bulk `upsert` endpoint use for speed (all-or-nothing per 100, so needs a retry strategy).
- Port to the TanStack Router host (`care_fe` develop) when deployments move off 3.0.
