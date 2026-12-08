# End-to-end tests (local CARE only)

Browser tests (Playwright, headless Chromium) that drive the plug inside a real
care_fe 3.0.5 host against a local CARE backend. Never point these at staging or production.

## Stack

1. Backend, `3.0` branch: `git archive 3.0 | tar -x -C <dir>` from a `care` checkout, then in `<dir>`:
   ```bash
   docker compose -p care_pn -f docker-compose.yaml -f docker-compose.local.yaml up -d --build --wait
   docker compose -p care_pn exec -T backend bash -c "python manage.py migrate --noinput && python manage.py load_fixtures"
   ```
   (No 3.0 image is published on ghcr, so it is built from source.)
2. Host: a care_fe 3.0.5 copy with `.env.local` = `REACT_CARE_API_URL=http://127.0.0.1:9000`, `npm ci && npm run dev` (:4000).
3. Plug: `npm run start` in this repo (:4173).

## Run

```bash
npx playwright install chromium            # once
node e2e/register-plug.mjs                  # prints facility IDs, registers the plug
npm run seed -- --facility <FACILITY WITH PATIENTS id> --other-facility <SECONDARY FACILITY id>
node e2e/run.mjs <facilityId> <otherFacilityId> <outDir>    # main flow (needs a clean DB + one seed)
npm run seed -- --facility <id> --other-facility <id>       # fresh rows for the cancel test
node e2e/cancel.mjs <facilityId> <outDir>

# More than 200 products: multi-page scan + bulk apply
npm run seed -- --facility <id> --other-facility <id> --bulk 450
node e2e/bulk.mjs <facilityId> <outDir>

# Host pages unchanged by the plug (page loads only; works against any CARE frontend)
PLUG_DIST=dist node e2e/isolation.mjs http://localhost:4000/login
```

`run.mjs` expects a freshly seeded facility. Reset with `docker compose -p care_pn ... down -v` and reload fixtures.
