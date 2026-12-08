# care_product_normaliser_fe

A CARE frontend plug that cleans up product names. It adds **Normalise product names**
to the facility sidebar. A facility admin scans the facility's product knowledge,
reviews a suggested clean name for each product, checks a plan of exactly what will
change, and applies it.

- **Frontend only.** It uses CARE's existing REST API. No backend plug, migrations or new endpoints.
- **Safe by design.** Nothing is saved until you apply a reviewed plan. Every old name is kept as an
  `original_name` alternate name, so searches by the old name still work and any rename can be undone by hand.
- **Host version:** care_fe **3.0.x** (Raviger router, `@originjs/vite-plugin-federation`).

| Before | After |
|---|---|
| `PARACETAMOL 500MG TAB` | `Paracetamol 500 mg Tablet` |
| `Paracetamol 250mg / 5ml syp` | `Paracetamol 250 mg/5 mL Syrup` |
| `Inj. Ceftriaxone 1gm` | `Injection Ceftriaxone 1 g` |
| `E/D MOXIFLOXACIN` | `Eye drops Moxifloxacin` |
| `Albendazole 200 mg/5 ml Oral Suspension` | `Albendazole 200 mg/5 mL Oral suspension` |
| `Xylometazoline Nasal Drops 0. 1 %` | `Xylometazoline Nasal drops 0.1%` |

---

## Contents

1. [How it works](#how-it-works)
2. [Add it to a CARE instance](#add-it-to-a-care-instance)
3. [Use it](#use-it)
4. [Undo a rename](#undo-a-rename)
5. [Troubleshooting](#troubleshooting)
6. [Develop](#develop)

---

## How it works

### The flow

```
Scan ──▶ Review ──▶ Plan ──▶ Apply ──▶ Results
 │         │          │        │          │
 │         │          │        │          └─ counts + CSV of what happened
 │         │          │        └─ per product: fresh read → skip if changed → rename
 │         │          └─ frozen list of renames + plan CSV; only this list runs
 │         └─ suggested names, diff, edit, tick, filters, warnings
 └─ reads every product knowledge entry owned by the facility
```

1. **Scan.** Pages through `GET /api/v1/product_knowledge/?facility=<id>` (200 at a time).
   Only the facility's own entries are included. Instance-wide entries, shared by all
   facilities, are never touched.
2. **Suggest.** Each name goes through `normalise()`, a pure function (see [Rules](#rules)).
   Each row gets a status:
   - `Changed`: there is a suggestion; it's ticked by default for admins.
   - `No change`
   - `Too long`: the suggestion is over 255 characters, so it can't be ticked.
   - `Name required`: an edit left the name empty.

   Each row can also carry warning flags:
   - **Possible duplicate:** another product of the same type ends up with the same name. It's flagged, never merged.
   - **Trailing zero:** for example `5.0 mg`. It's flagged, never auto-fixed.
3. **Review.** A table shows the current name, an editable suggestion, and a highlighted diff:
   removed text is struck through in red, added text is green.
4. **Plan.** "Review plan" freezes the ticked rows into a plan, Terraform style:
   ```
   Plan: 24 to rename, 24 alternate names to add, 0 to delete.
   ~ Paracetamol 500 mg Tablet
       name: "PARACETAMOL 500MG TAB" → "Paracetamol 500 mg Tablet"
       + alternate name (original_name): "PARACETAMOL 500MG TAB"
   ```
   You can download the plan as CSV for someone else to review. **Apply plan** runs exactly this list.
5. **Apply.** Four workers rename products in parallel. For each product:
   1. Re-read it (`GET /api/v1/product_knowledge/{slug}/`).
   2. If it was renamed since the scan, **skip** it ("changed since scan"). If it was deleted, skip it too.
   3. Otherwise `PUT` the minimal update: `status`, `product_type`, `base_unit` and `slug_value`, all
      copied from the fresh read, plus the new `name` and the `names` list with the old name appended as `original_name`.

   Slug, category, code, base unit, status and definitional data are not modified.
   **Cancel** stops new products from starting; ones already in progress finish.
6. **Results.** Counts of updated, skipped, failed and not-started products, plus a CSV
   (`slug, old_name, new_name, result, message`).

### Rules

`normalise(name)` only makes cosmetic changes. It **never reorders words and never changes
digits** (the one exception: it adds a leading zero, `.5` → `0.5`). It is idempotent:
running it twice gives the same result. In order, it does the following:

| Step | What it does | Example |
|---|---|---|
| Whitespace | Unicode NFC, tabs/non-breaking spaces → space, trim, collapse runs | `Cotton  roll` → `Cotton roll` |
| Punctuation | Drop trailing `.` `,` `;` `-`; tidy `( x )` and ` ,` | `Lotion 1% W/V,` → `Lotion 1% w/v` |
| Separators | `+` gets one space each side; `/` gets none | `a+b` → `a + b`, `mg / ml` → `mg/mL` |
| Numbers | `0. 5` → `0.5`, `.5` → `0.5`, `5 %` → `5%` | |
| Units | Space between number and unit; canonical spelling ([UCUM](https://ucum.org)): `mg`, `mcg`, `g`, `kg`, `mL`, `L`, `IU`, `cm`, `mm`; `cc` → `mL` | `500MG` → `500 mg`, `10cc` → `10 mL` |
| Dosage forms | Abbreviations → [SNOMED CT](https://www.snomed.org) basic dose forms | `tab`, `TABS` → `Tablet`; `syp` → `Syrup`; `inj` → `Injection` |
| SNOMED phrases | Dose-form phrases already in a name → SNOMED preferred term (sentence case) | `ORAL DROPS` → `Oral drops`, `e/d` → `Eye drops` |
| Casing | Names written entirely in upper or lower case → Title Case. Mixed-case names keep their casing, so Latin names like `Arnica montana` survive. Acronyms stay (`ORS`, `HCl`, `PCM`, `IP`), `b12` → `B12`, small words (`and`, `of`, `for`) lower case | `IRON AND FOLIC ACID` → `Iron and Folic Acid` |

Deliberately **not** changed:
- needle gauges (`26G`)
- homeopathic potencies (`1M`, `30C`)
- route-qualified forms the name doesn't state (`cream` never becomes "Cutaneous cream")
- spelling mistakes

All lists live in [`src/normalise/rules.ts`](src/normalise/rules.ts), so they can be tuned
without touching the logic. The SNOMED dose-form list is generated into
[`src/normalise/snomedDoseForms.ts`](src/normalise/snomedDoseForms.ts).
Why each rule exists is recorded in [`decisions.md`](decisions.md).

### Permissions

The plug checks permissions up front to explain what you can do; the backend enforces them.

| Who | Scan and review | Apply |
|---|---|---|
| Superuser | ✅ | ✅ |
| User with `can_write_product_knowledge` in the facility's **root** organisation (e.g. Facility Admin, Admin) | ✅ | ✅ |
| User with `can_read_product_knowledge` only (e.g. Nurse) | ✅ (shows "Preview only", nothing pre-selected) | ❌ |
| No product-knowledge access | ❌ ("No access") | ❌ |

---

## Add it to a CARE instance

You need: a CARE **3.0.x** frontend, a superuser (or staff) account on that instance, and somewhere to host static files.

### 1. Build

```bash
git clone https://github.com/egovhealthcare/care_product_normaliser_fe.git
cd care_product_normaliser_fe
npm ci
npm test          # optional
npm run build     # → dist/
```

`dist/` holds everything to host:

```
dist/
  assets/remoteEntry.js   ← the URL you register in CARE
  assets/*.js, *.css      ← chunks loaded by remoteEntry.js
  locale/en.json          ← UI strings
  _headers                ← CORS headers (Cloudflare Pages / Netlify)
```

### 2. Host `dist/` as a static site

Any static host works, but it must serve these files **cross-origin**: CARE loads them as
ES modules from its own domain.

| Host | Notes |
|---|---|
| GitHub Pages | Sends `Access-Control-Allow-Origin: *` by default. Publish `dist/`. |
| Cloudflare Pages / Netlify | `dist/_headers` sets the CORS headers. |
| nginx / S3 / other | Add `Access-Control-Allow-Origin: *` (or the CARE origin) for `GET`/`HEAD`/`OPTIONS`, and preferably `Cache-Control: no-cache` on `assets/remoteEntry.js`. |

Check it by opening `https://<your-host>/<path>/assets/remoteEntry.js`, which should load.

> **Content Security Policy.** CARE deployments restrict where scripts and fetches may come
> from. With the GCP template (`gcp_template`, `deploy/variables.tf` → `csp_allowed_hosts`),
> `https://*.github.io`, `https://*.pages.dev`, `https://*.ohc.network` and
> `https://*.10bedicu.in` / `.org` are already allowed. Any other host must be added there
> (for both script and connect sources) and the frontend redeployed.

### 3. Register it in CARE

1. Sign in to CARE as a **superuser**.
2. Go to **Admin → Apps** (`/admin/apps`) → **Add New Config**.
3. **Slug:** `care_product_normaliser_fe`
4. **Meta (JSON):**

   If the plug is at the **root** of its domain (e.g. `https://normaliser.example.org/`):
   ```json
   {
     "url": "https://normaliser.example.org/assets/remoteEntry.js",
     "name": "care_product_normaliser_fe"
   }
   ```

   If the plug is under a **sub-path** (e.g. GitHub Pages `https://<org>.github.io/care_product_normaliser_fe/`),
   also set `localPath`. Without it CARE looks for the UI strings at the domain root,
   and the page shows raw keys like `page.title`.
   ```json
   {
     "url": "https://<org>.github.io/care_product_normaliser_fe/assets/remoteEntry.js",
     "name": "care_product_normaliser_fe",
     "localPath": "https://<org>.github.io/care_product_normaliser_fe"
   }
   ```
   `name` must stay `care_product_normaliser_fe`. It's the translation namespace the plug uses.
5. **Save**, then reload CARE.

No backend change, image rebuild or frontend redeploy is needed (unless you had to change the CSP).
Deploy-states repos set `REACT_ENABLED_APPS=""`, so plugs are enabled at runtime through this page.

### 4. Check it

1. Open any facility. The sidebar shows a new **Normalise product names** item, at the bottom when the sidebar is expanded.
2. It opens `/facility/<facility id>/normalise_product_names`.
3. The browser console shows no errors for `remoteEntry.js`, `assets/…` or `locale/en.json`.
4. Other CARE pages look exactly as before. CARE loads the plug's stylesheet on every page (including
   login), so the plug is built to touch nothing outside its own page; see
   [Isolation](#isolation). To check a host page:

   ```bash
   npm run e2e:isolation -- https://<care-frontend>/login
   ```

To remove the plug, delete the config in **Admin → Apps**. Renames already applied stay.

---

## Use it

1. **Open the page:** choose the facility in CARE, then **Normalise product names** in the sidebar.
2. **Scan:** click **Scan products**. It shows a progress count, then a table of every product the facility owns.
3. **Review the suggestions:**
   - **Changes** column: red strikethrough is removed text, green is added text, `␣` is a space.
   - **Show** filter: *All*, *Changed only*, *Possible duplicates*, or *Trailing-zero warnings*. **Search** matches the current or suggested name.
   - **Edit** a suggestion in place: press Enter or click away to keep it, Escape to undo the edit.
   - **Untick** anything you don't want renamed. Use **Select all changed** / **Clear** for bulk changes.
   - **Possible duplicate** means another product of the same type will have the same name. The plug doesn't merge them; decide separately whether one should be retired.
   - **Trailing zero** means a number like `5.0`. If it's a dose, edit it to `5` (`5.0 mg` can be misread as `50 mg`).
4. **Review the plan:** click **Review plan (N renames)** and read the list.
   - **Download plan (CSV)** if someone else should approve it first.
   - **Back to review** to change something.
5. **Apply:** click **Apply plan**. A progress bar shows each rename.
   - **Cancel** stops new products from starting. The browser warns you if you try to leave mid-run.
6. **Results:**
   - The page shows how many were *updated*, *skipped (changed since scan)*, *skipped (no longer exists)*, *failed* (with the server's reason) and *not started*.
   - **Download CSV** keeps a record.
   - **Scan again** shows what's left.

Tips:
- Start with **Changed only** and work through it in batches. You can scan, apply and scan again as often as you like.
- A product someone edits while you review is never overwritten. It's skipped, and the next scan shows it again.
- The renamed product is the same record, so stock, prescriptions and requests that use it show the new name immediately.

---

## Undo a rename

Every renamed product keeps its previous name in its alternate names, with type `original_name`.
To revert one, open it in the facility's product knowledge settings, set **Name** back to
the `original_name` value, and save. Searching by the old name finds the product
throughout, because alternate names are searchable.

---

## Troubleshooting

| Symptom | Cause / fix |
|---|---|
| Other CARE pages look broken (e.g. blank login form) | The plug's CSS is leaking. Delete the plug config, then run `npm run build` (it fails on any unscoped CSS) and `npm run e2e:isolation`. |
| No sidebar item | The plug config is missing or its `url` is wrong. Open the `url` in a browser; check the console for CORS or CSP errors. |
| Page shows keys like `page.title` | The UI strings didn't load. Add `localPath` to the meta (sub-path hosting), and check that `locale/en.json` is served with CORS. |
| "Preview only" | Your role can read but not rename product knowledge in the facility's root organisation. |
| "No access" | You can't read product knowledge in this facility. |
| "Session expired" | Your CARE login timed out. Reload CARE and sign in. |
| A row failed with a unit error | Some old records have a base unit the backend no longer accepts. Fix the product in CARE's product knowledge form, then scan again. |
| Old name not kept (note in results) | The product's alternate names are nearly full (the backend's 2,048-character search cache). The rename still happened. |

---

## Develop

```bash
npm install
npm test                    # unit tests (Vitest)
npm run lint && npm run typecheck
npm run start               # build + preview on http://localhost:4173/assets/remoteEntry.js
npm run snomed:dose-forms   # regenerate the SNOMED dose-form list (read-only, tx.fhir.org)
```

Run it against a **local** CARE stack, then register it with meta
`{"url": "http://localhost:4173/assets/remoteEntry.js", "name": "care_product_normaliser_fe"}`.
Use local data only:

```bash
npm run seed -- --facility <uuid> --other-facility <uuid>   # refuses non-localhost backends
```

### Isolation

CARE injects the plug's stylesheet into every page as soon as the plug is registered, so the plug
must not change anything outside its own page:

- **CSS:** a PostCSS step in `vite.config.ts` prefixes every rule with `.care-pn-root`, and the
  route renders inside `<div class="care-pn-root">`. Tailwind's global `@property` registrations
  are removed; their defaults are set inside the root instead. No theme variables, preflight or
  base styles are emitted.
- **Build check:** `npm run build` runs `scripts/check-css-isolation.mjs`, which fails on any
  unscoped selector, unlayered rule, new cascade layer or global at-rule (`@property`,
  `@keyframes`, `@font-face`, `@import`…).
- **Runtime check:** `npm run e2e:isolation -- <host-url>…` loads each host page with the plug
  blocked and with it loaded, and compares the layout and computed styles of every element.
  Set `PLUG_DIST=dist` to test a local build before deploying it. Page loads only.
- **JS:** the plug only reads the CARE token and `CARE_API_URL`, writes no globals, adds a
  `beforeunload` warning only while renames are being applied, and uses its own route and
  i18n namespace.

Browser end-to-end tests (Playwright) and the local stack setup are described in [`e2e/README.md`](e2e/README.md).

### Layout

| Path | What |
|---|---|
| `src/manifest.tsx` | Plug manifest: route + facility sidebar item |
| `src/pages/NormalisePage.tsx` | The page (scan → review → plan → apply → results) |
| `src/normalise/rules.ts` | Units, dosage forms, casing lists, so tune here |
| `src/normalise/normalise.ts` | The pure `normalise(name)` function |
| `src/normalise/snomedDoseForms.ts` | SNOMED CT dose forms (generated) |
| `src/normalise/warnings.ts` | Trailing-zero detection |
| `src/lib/review.ts`, `plan.ts`, `apply.ts`, `diff.ts`, `csv.ts` | Review model, plan, apply loop, diff, CSV |
| `src/api/` | `fetch` wrapper (CARE token per request) and endpoints |
| `public/locale/en.json` | All UI strings |
| `scripts/` | Seed data, SNOMED generator |
| `e2e/` | Playwright end-to-end tests |

Project records: [`plan.md`](plan.md) (status), [`decisions.md`](decisions.md) (why), [`roadmap.md`](roadmap.md) (next).

SNOMED CT content © SNOMED International, used under the SNOMED CT licence.
