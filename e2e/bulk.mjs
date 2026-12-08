// Multi-page scan + bulk apply against a LOCAL CARE stack (see e2e/README.md).
// Seed first with more than 200 rows:
//   npm run seed -- --facility <id> --other-facility <id> --bulk 450
// Usage: node e2e/bulk.mjs <facilityId> <outDir>
import { readFileSync } from "fs";
import { chromium } from "playwright";

const [FAC, OUT] = process.argv.slice(2);
const API = "http://127.0.0.1:9000";
const FE = "http://localhost:4000";
const PAGE = `${FE}/facility/${FAC}/normalise_product_names`;

const results = [];
const check = (name, ok, detail = "") => {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  — ${detail}` : ""}`);
};

async function api(method, path, token) {
  const res = await fetch(API + path, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  });
  return res.json();
}
const login = async (u, p) =>
  (await fetch(`${API}/api/v1/auth/login/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: u, password: p }),
  })).json();
async function listAll(token) {
  const out = [];
  for (let o = 0; ; o += 200) {
    const data = await api("GET", `/api/v1/product_knowledge/?facility=${FAC}&limit=200&offset=${o}`, token);
    out.push(...data.results);
    if (data.results.length === 0 || out.length >= data.count) return out; // no `next` in CARE 3.0
  }
}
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

const admin = await login("admin", "admin");
const facAdmin = await login("care-fac-admin", "Ohcn@123");
const before = (await listAll(admin.access)).filter((p) => !p.is_instance_level);
const expectedPages = Math.ceil(before.length / 200);
check("facility has more than 200 products", before.length > 200, `${before.length} rows, ${expectedPages} pages`);

const browser = await chromium.launch();
const ctx = await browser.newContext({ acceptDownloads: true, viewport: { width: 1440, height: 1000 } });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
const listOffsets = [];
page.on("request", (r) => {
  const u = new URL(r.url());
  if (r.method() === "GET" && u.pathname === "/api/v1/product_knowledge/") listOffsets.push(u.searchParams.get("offset"));
});
let puts = 0;
page.on("request", (r) => r.method() === "PUT" && puts++);

await page.goto(FE + "/");
await page.evaluate(({ access, refresh }) => {
  localStorage.setItem("care_access_token", access);
  localStorage.setItem("care_refresh_token", refresh);
}, facAdmin);
await page.goto(PAGE);
await page.getByRole("heading", { name: "Normalise product names" }).waitFor({ timeout: 30000 });

// ---------- Scan ----------
const t0 = Date.now();
await page.getByRole("button", { name: /^(Scan products|Scan again)$/ }).first().click();
await page.getByRole("table").first().waitFor({ timeout: 120000 });
const scanMs = Date.now() - t0;
await page.getByLabel("Show").selectOption("all");
// The table renders 200 rows at a time; selection and apply cover all rows.
const firstRender = await page.locator("tbody tr").count();
const more = page.getByRole("button", { name: /Show more$/ });
const moreText = await more.textContent().catch(() => "");
check("table renders in steps with a Show more button", firstRender === Math.min(200, before.length),
  `${firstRender} rows, "${moreText}"`);
while (await more.isVisible()) await more.click();
const rowCount = await page.locator("tbody tr").count();
check("scan requested every page", listOffsets.length === expectedPages,
  `offsets ${listOffsets.join(",")}; scan took ${scanMs} ms`);
check("table shows every product", rowCount === before.length, `${rowCount} rows vs ${before.length} in API`);
const totalText = await page.getByText(/^\d+ products?$/).first().textContent();
check("product total matches API", totalText === `${before.length} products`, totalText);
const shown = await page.locator("tbody").innerText();
const lastBulk = before.filter((p) => p.name.startsWith("BULK ")).at(-1);
check("rows from the last page are in the table", lastBulk && shown.includes(lastBulk.name), lastBulk?.name);

// ---------- Plan + apply all ticked rows ----------
const selected = Number((await page.getByText(/^\d+ selected$/).textContent()).split(" ")[0]);
check("changed rows pre-selected across pages", selected > 200, `${selected} selected`);
await page.getByRole("button", { name: /^Review plan/ }).click();
await page.getByRole("heading", { name: "Plan" }).waitFor();
const summary = await page.getByText(/^Plan: /).textContent();
check("plan covers every selected row", summary.includes(String(selected)), summary);
while (await more.isVisible()) await more.click();
const planItems = await page.locator("ol > li").count();
check("plan lists every selected row after Show more", planItems === selected, `${planItems} items`);

const t1 = Date.now();
await page.getByRole("button", { name: /^Apply plan/ }).click();
await page.getByRole("heading", { name: "Results" }).waitFor({ timeout: 600000 });
const applyMs = Date.now() - t1;
const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download CSV" }).click()]);
await dl.saveAs(`${OUT}/bulk-report.csv`);
await page.screenshot({ path: `${OUT}/bulk-report.png`, fullPage: false });
const report = parseCsv(readFileSync(`${OUT}/bulk-report.csv`, "utf8")).slice(1);
const updated = report.filter((r) => r[3] === "updated");
check("report has a row per selected product", report.length === selected, `${report.length} rows`);
check("every selected product updated", updated.length === selected,
  `${updated.length} updated, ${puts} PUTs, apply took ${applyMs} ms`);

// ---------- Backend state ----------
const after = new Map((await listAll(admin.access)).map((p) => [p.slug, p]));
const wrong = updated.filter(([slug, oldName, newName]) => {
  const p = after.get(slug);
  return !p || p.name !== newName || !p.names.some((n) => n.name_type === "original_name" && n.name === oldName);
});
check("backend has every new name, old name kept as original_name", wrong.length === 0,
  wrong.slice(0, 3).map((r) => r[0]).join(", "));
check("no products added or lost", after.size === before.length, `${after.size} vs ${before.length}`);
check("no console errors", errors.length === 0, errors.slice(0, 3).join(" | "));

await browser.close();
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} checks passed`);
process.exit(failed ? 1 : 0);
