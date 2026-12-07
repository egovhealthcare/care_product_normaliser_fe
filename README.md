# care_product_normaliser_fe

CARE 3.0.x frontend plug that adds **Normalise product names** to the facility sidebar.
A facility admin scans the facility's own product knowledge, reviews suggested clean
names, and applies the ones they approve. Every old name is kept as an `original_name`
alternate name, so searches by the old name still work.

Frontend only: it uses CARE's existing REST API.

## Develop

```bash
npm install
npm test
npm run lint && npm run typecheck
npm run start   # build + preview on http://localhost:4173/assets/remoteEntry.js
```

Register in CARE (superuser): Admin → Apps → Add

- slug: `care_product_normaliser_fe`
- meta: `{"url": "http://localhost:4173/assets/remoteEntry.js", "name": "care_product_normaliser_fe"}`

Seed messy test data (local backend only):

```bash
npm run seed -- --facility <uuid> --other-facility <uuid>
```

## Layout

- `src/normalise/rules.ts`: unit, dosage-form and casing lists. Tune here.
- `src/normalise/snomedDoseForms.ts`: SNOMED CT dose-form terms (generated; `npm run snomed:dose-forms`).
- `src/normalise/normalise.ts`: the pure `normalise(name)` function.
- `src/lib/apply.ts`: rename loop (fresh read, minimal PUT, cancel).
- `src/pages/NormalisePage.tsx`: the page.
- `public/locale/en.json`: all UI strings.

See `plan.md`, `decisions.md` and `roadmap.md`.
