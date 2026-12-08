// Check that loading the plug leaves host pages unchanged.
//
// Opens each page twice, once with the plug's origin blocked and once with it
// loaded, and compares the layout and key computed styles of every element.
// GET page loads only; nothing is submitted.
//
//   node e2e/isolation.mjs <host-url> [<host-url>...]
//     PLUG_ORIGIN  plug origin as registered in plug_config
//                  (default https://care-product-normaliser-fe.pages.dev)
//     PLUG_DIST    serve this local build in place of the plug origin
//                  (e.g. dist), to check a build before deploying it

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";

const urls = process.argv.slice(2);
if (urls.length === 0) {
  console.error("usage: node e2e/isolation.mjs <host-url> [<host-url>...]");
  process.exit(2);
}
const origin = new URL(process.env.PLUG_ORIGIN ?? "https://care-product-normaliser-fe.pages.dev")
  .origin;
const dist = process.env.PLUG_DIST;
const TYPES = { ".css": "text/css", ".json": "application/json" };

const PROPS = ["display", "visibility", "position", "opacity", "color", "background-color",
  "font-size", "font-weight", "margin", "padding", "border-width", "z-index", "overflow"];

async function fingerprint(browser, url, withPlug) {
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  let plugRequests = 0;
  await page.route((u) => u.origin === origin, (route) => {
    if (!withPlug) return route.abort();
    plugRequests++;
    if (!dist) return route.continue();
    const file = join(dist, new URL(route.request().url()).pathname);
    if (!existsSync(file)) return route.fulfill({ status: 404 });
    const type = TYPES[file.slice(file.lastIndexOf("."))] ?? "application/javascript";
    return route.fulfill({
      body: readFileSync(file),
      headers: { "content-type": type, "access-control-allow-origin": "*" },
    });
  });
  await page.goto(url, { waitUntil: "networkidle", timeout: 60000 });
  await page.waitForTimeout(2000);
  const elements = await page.evaluate((props) => {
    const out = [];
    for (const el of document.body.querySelectorAll("*")) {
      // Plug-owned nodes (sidebar link, plug page) are expected to differ.
      if (el.closest(".care-pn-root, [href*='normalise_product_names']")) continue;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      out.push([el.tagName, Math.round(r.x), Math.round(r.y), Math.round(r.width),
        Math.round(r.height), ...props.map((p) => cs.getPropertyValue(p))].join("|"));
    }
    return out;
  }, PROPS);
  await page.close();
  return { elements, plugRequests };
}

const browser = await chromium.launch();
let failed = false;
for (const url of urls) {
  const without = await fingerprint(browser, url, false);
  const withPlug = await fingerprint(browser, url, true);
  const diffs = without.elements
    .map((e, i) => [e, withPlug.elements[i]])
    .filter(([a, b]) => a !== b);
  const countDiff = without.elements.length !== withPlug.elements.length;
  if (withPlug.plugRequests === 0) {
    console.log(`?? ${url}: the plug was never requested (is it registered on this host?)`);
    failed = true;
  } else if (diffs.length || countDiff) {
    failed = true;
    console.log(`FAIL ${url}: ${diffs.length} elements differ` +
      (countDiff ? `, element count ${without.elements.length} → ${withPlug.elements.length}` : ""));
    for (const [a, b] of diffs.slice(0, 5)) console.log(`  without: ${a}\n  with:    ${b}`);
  } else {
    console.log(`ok   ${url}: ${without.elements.length} elements identical`);
  }
}
await browser.close();
process.exit(failed ? 1 : 0);
