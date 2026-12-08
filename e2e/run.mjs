// End-to-end check of care_product_normaliser_fe against a LOCAL CARE stack (see e2e/README.md).
// Usage: node run.mjs <facilityId> <otherFacilityId> <outDir>
import { readFileSync, writeFileSync } from "fs";
import { chromium } from "playwright";

const [FAC, OTHER, OUT] = process.argv.slice(2);
const API = "http://127.0.0.1:9000";
const FE = "http://localhost:4000";
const PAGE = `${FE}/facility/${FAC}/normalise_product_names`;

const results = [];
const check = (name, ok, detail = "") => {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  — ${detail}` : ""}`);
};

async function api(method, path, token, body) {
  const res = await fetch(API + path, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => null);
  return { status: res.status, data };
}
const login = async (u, p) => (await api("POST", "/api/v1/auth/login/", null, { username: u, password: p })).data;
async function listAll(token, facility) {
  const out = [];
  for (let o = 0; ; o += 200) {
    const { data } = await api("GET", `/api/v1/product_knowledge/?facility=${facility}&limit=200&offset=${o}`, token);
    out.push(...data.results);
    if (data.results.length === 0 || out.length >= data.count) return out; // no `next` in CARE 3.0
  }
}
const pick = (p) => ({
  slug: p.slug, category: p.category, code: p.code, base_unit: p.base_unit,
  status: p.status, definitional: p.definitional, product_type: p.product_type,
});

async function openAs(browser, creds, label) {
  const ctx = await browser.newContext({ acceptDownloads: true, viewport: { width: 1440, height: 1000 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("console", (m) => m.type() === "error" && errors.push(`console: ${m.text()} ${m.location()?.url ?? ""}`));
  await page.goto(FE + "/");
  await page.evaluate(({ access, refresh }) => {
    localStorage.setItem("care_access_token", access);
    localStorage.setItem("care_refresh_token", refresh);
  }, creds);
  // Go to the facility, then use the sidebar link (proves navItems wiring).
  await page.goto(`${FE}/facility/${FAC}/overview`);
  // Sidebar is collapsed to icons by default, so find the link by href.
  const link = page.locator('a[href$="/normalise_product_names"]');
  await link.first().waitFor({ timeout: 30000 });
  const href = await link.first().getAttribute("href");
  await link.first().click();
  await page.getByRole("heading", { name: "Normalise product names" }).waitFor({ timeout: 30000 });
  check(`[${label}] sidebar link opens plug page`, page.url() === PAGE, `href=${href}`);
  check(`[${label}] no console errors loading host + plug`, errors.length === 0, errors.slice(0, 3).join(" | "));
  return { ctx, page, errors };
}

async function scan(page) {
  const btn = page.getByRole("button", { name: /^(Scan products|Scan again)$/ }).first();
  await btn.click();
  await page.getByRole("table").first().waitFor({ timeout: 60000 });
  await page.getByLabel("Show").selectOption("all");
}

const browser = await chromium.launch();
const admin = await login("admin", "admin");
const facAdmin = await login("care-fac-admin", "Ohcn@123");
const nurse = await login("care-nurse", "Ohcn@123");

// ---------- Scope ----------
const facRows = await listAll(admin.access, FAC);
const instanceRows = (await api("GET", "/api/v1/product_knowledge/?limit=200", admin.access)).data.results;
const otherRows = await listAll(admin.access, OTHER);

// ---------- Nurse: read-only ----------
{
  const { ctx, page, errors } = await openAs(browser, nurse, "nurse");
  check("[nurse] read-only notice shown", await page.getByText("Preview only").waitFor({ timeout: 15000 }).then(() => true, () => false));
  await scan(page);
  const rowCount = await page.locator("tbody tr").count();
  check("[nurse] scan works", rowCount > 0, `${rowCount} rows rendered`);
  const plan = page.getByRole("button", { name: /^Review plan/ });
  check("[nurse] apply (review plan) disabled", await plan.isDisabled());
  check("[nurse] checkboxes disabled", await page.locator("tbody input[type=checkbox]").first().isDisabled());
  check("[nurse] nothing pre-selected", (await page.getByText(/^\d+ selected$/).textContent()) === "0 selected");
  await page.screenshot({ path: `${OUT}/nurse.png`, fullPage: false });
  writeFileSync(`${OUT}/errors-nurse.txt`, errors.join("\n"));
  await ctx.close();
}

// ---------- Facility admin: full flow ----------
const before = Object.fromEntries((await listAll(admin.access, FAC)).map((p) => [p.slug, p]));
const { ctx, page, errors } = await openAs(browser, facAdmin, "fac-admin");
check("[fac-admin] no read-only notice", !(await page.getByText("Preview only").isVisible()));
await scan(page);

const totalText = await page.getByText(/^\d+ products?$/).first().textContent();
check("scan count equals facility's own rows", totalText === `${facRows.length} products`, `${totalText} vs API ${facRows.length}`);
const allText = await page.locator("tbody").innerText();
// The table shows 200 at a time; facility has fewer in the seed, so all rows are present.
check("instance-wide seed row absent", !instanceRows.some((r) => r.name.startsWith("INSTANCE WIDE") && allText.includes(r.name)));
check("instance-wide rows never in scan", instanceRows.every((r) => !facRows.some((f) => f.slug === r.slug)));
check("other-facility seed row absent", !allText.includes("OTHER FACILITY PCM"));
check("diff highlighting present", (await page.locator("tbody del").count()) > 0 && (await page.locator("tbody ins").count()) > 0);
check("possible duplicates flagged", (await page.getByText("Possible duplicate").count()) >= 2);

// Untick one changed row.
const keepRow = Object.values(before).find((p) => p.name === "Cotton  roll 500 GMS");
await page.getByLabel(`Rename ${keepRow.name}`).uncheck();
// Edit one suggestion.
const editRow = Object.values(before).find((p) => p.name === "AMBROXOL HCL SYP");
const editInput = page.getByLabel(`Suggested name for ${editRow.name}`);
await editInput.fill("Ambroxol HCl Syrup 30 mg/5 ml (edited)");
await editInput.press("Enter");
// Change one row behind the plug's back (another tab).
const raceRow = Object.values(before).find((p) => p.name === "ORS powder 21.8GM");
const race = await api("PUT", `/api/v1/product_knowledge/${encodeURIComponent(raceRow.slug)}/`, admin.access, {
  status: raceRow.status, product_type: raceRow.product_type, base_unit: raceRow.base_unit,
  slug_value: raceRow.slug_config.slug_value, name: "ORS Powder 21.8 g (edited elsewhere)",
});
check("simulated concurrent edit accepted by API", race.status === 200, `status ${race.status}`);

// Over-long row cannot be ticked: edit to 256 chars.
const longRow = Object.values(before).find((p) => p.name === "Glycopyrrolate  Injection 0.2 mg/ml");
const longInput = page.getByLabel(`Suggested name for ${longRow.name}`);
await longInput.fill("X".repeat(256));
await longInput.press("Enter");
check(">255 chars row not tickable", await page.getByLabel(`Rename ${longRow.name}`).isDisabled());

// ---------- Plan ----------
const tickedText = await page.getByText(/^\d+ selected$/).textContent();
const ticked = Number(tickedText.split(" ")[0]);
await page.getByRole("button", { name: /^Review plan/ }).click();
await page.getByRole("heading", { name: "Plan" }).waitFor();
const summary = await page.getByText(/^Plan: /).textContent();
check("plan summary shown", summary.startsWith(`Plan: ${ticked} to rename`), summary);
check("plan lists edited name", await page.getByText("Ambroxol HCl Syrup 30 mg/5 ml (edited)", { exact: false }).first().isVisible());
check("plan excludes unticked row", !(await page.locator("ol").innerText()).includes(keepRow.name));
check("plan shows untouched-fields note", await page.getByText(/Slug, category, code, base unit, status and definitional data are not modified/).isVisible());
const [planDl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download plan (CSV)" }).click()]);
await planDl.saveAs(`${OUT}/plan.csv`);
const planLines = readFileSync(`${OUT}/plan.csv`, "utf8").trim().split(/\r\n/);
check("plan CSV has header + one line per planned rename", planLines[0] === "slug,product_type,old_name,new_name,alternate_name" && planLines.length === ticked + 1, `${planLines.length - 1} rows`);
await page.screenshot({ path: `${OUT}/plan.png`, fullPage: false });

// ---------- Apply ----------
await page.getByRole("button", { name: /^Apply plan/ }).click();
await page.getByRole("heading", { name: "Results" }).waitFor({ timeout: 120000 });
const reportText = await page.locator("section").filter({ hasText: "Results" }).innerText();
const [repDl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download CSV" }).click()]);
await repDl.saveAs(`${OUT}/report.csv`);
await page.screenshot({ path: `${OUT}/report.png`, fullPage: true });
// Minimal RFC 4180 parser (names can contain commas and quotes).
const parseCsv = (text) => {
  const rows = []; let row = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
    else if (c === '"') q = true; else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\r") {} else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; } else cell += c;
  }
  return rows;
};
const report = parseCsv(readFileSync(`${OUT}/report.csv`, "utf8")).slice(1);
const outcome = (slug) => report.find((r) => r[0] === slug)?.[3];

check("race row skipped as changed since scan", outcome(raceRow.slug) === "skipped_changed", outcome(raceRow.slug));
const updatedSlugs = report.filter((r) => r[3] === "updated").map((r) => r[0]);
check("some rows updated", updatedSlugs.length > 0, `${updatedSlugs.length} updated; report: ${reportText.replace(/\n/g, " | ").slice(0, 200)}`);
const failed = report.filter((r) => r[3] === "failed");
check("no failed rows", failed.length === 0, failed.slice(0, 3).map((r) => r.slice(3).join(" ")).join(" ; "));

// ---------- Verify in the backend ----------
const after = Object.fromEntries((await listAll(admin.access, FAC)).map((p) => [p.slug, p]));
check("unticked row unchanged", after[keepRow.slug].name === keepRow.name);
check("edited suggestion saved", after[editRow.slug].name === "Ambroxol HCl Syrup 30 mg/5 ml (edited)" || outcome(editRow.slug) !== "updated", after[editRow.slug].name);
let fieldsOk = true, altOk = true, searchOk = true;
for (const slug of updatedSlugs) {
  const b = before[slug], a = after[slug];
  if (JSON.stringify(pick(b)) !== JSON.stringify(pick(a))) fieldsOk = false;
  if (!(a.names ?? []).some((n) => n.name_type === "original_name" && n.name === b.name)) altOk = false;
  const s = await api("GET", `/api/v1/product_knowledge/?facility=${FAC}&alternate_names=${encodeURIComponent(b.name.trim())}`, admin.access);
  if (!s.data.results.some((r) => r.slug === slug)) searchOk = false;
}
check("slug/category/code/base unit/status/definitional unchanged", fieldsOk);
check("old name stored as original_name", altOk);
check("search by old name (alternate_names) finds renamed product", searchOk);
check("no rows outside the plan changed", Object.keys(before).every((s) => updatedSlugs.includes(s) || s === raceRow.slug || after[s].name === before[s].name));

writeFileSync(`${OUT}/errors-fac-admin.txt`, errors.join("\n"));
check("no console errors on plug page", errors.length === 0, errors.slice(0, 3).join(" | "));
await ctx.close();
await browser.close();
writeFileSync(`${OUT}/results.json`, JSON.stringify(results, null, 2));
console.log(`\n${results.filter((r) => r.ok).length}/${results.length} checks passed`);
