# Roadmap

## v1 — review and rename (in progress)

- [x] Normaliser with tunable rules, tuned on a read-only staging sample
- [x] Review table: edit, tick, filter, search, duplicate flags
- [x] Safe apply: fresh read, minimal PUT, old name kept as `original_name`, 4 workers, cancel
- [x] Report + CSV
- [x] Terraform-style plan before apply: highlighted diff, plan view, plan CSV
- [x] Local end-to-end verification against care_fe 3.0.5 + local backend `3.0` (E2E 33/33 + cancel 7/7)
- [x] Hotfix: plug CSS scoped to its own page; it was breaking host pages on staging (D42)
- [x] Fix: scans of facilities with more than 200 products (D45), tested with 1,501 products
- [x] Isolation guarantees: build-time CSS check, runtime host-page comparison, CI (D43)
- [ ] Run `e2e:isolation` against logged-in host pages (facility, patient, pharmacy) on the local stack
- [ ] Requester sign-off on rule defaults (`decisions.md` D7–D12)

## v1.x — after first use

- [x] GitHub repo: `egovhealthcare/care_product_normaliser_fe` (public)
- Decide on hosting (GitHub Pages / Cloudflare Pages / `*.ohc.network`, all allowed by the GCP CSP). Ask before publishing.
- [x] Install guide for new instances in README (D40); GitHub Pages needs `localPath` in meta (D41)
- Enable per environment through Admin → Apps (`REACT_ENABLED_APPS` is empty in deploy-states).
- Standards-based rules (D35):
  - [x] `mL` (UCUM/ISMP), `cc` → `mL`, trailing-zero warning (ISMP)
  - [x] Dosage-form wording from SNOMED CT dose forms (D36–D39)
  - [x] SNOMED sentence case ("Eye drops") confirmed (D38)
  - [x] Keep `INJ` as an abbreviation; only `INJ` (D44)
  - [ ] Optional synonym swaps toward SNOMED ("Enteric coated tablet" → "Gastro-resistant oral tablet", "Dry syrup" → "Powder for oral suspension"); these change words, so need sign-off
  - [ ] Decide on `IU` vs "international units" (ISMP)
  - [ ] Check how many staging products have coded `definitional` data (dose form, strength); if enough, build names from it
  - [ ] Spelling correction / drug-master matching via the NRCeS India Drug Extension (SNOMED affiliate licence)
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
