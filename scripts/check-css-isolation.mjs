// Fail the build if the plug stylesheet could affect host pages.
// The host injects this CSS on every page (including login), so every rule
// must be scoped under .care-pn-root and nothing may be document-wide.
//
//   node scripts/check-css-isolation.mjs [dist]   (runs after `npm run build`)

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import postcss from "postcss";

const SCOPE = ".care-pn-root ";
// Layer names the host already declares; anything else would reorder its cascade.
const ALLOWED_LAYERS = new Set(["properties", "theme", "utilities"]);
const ALLOWED_AT_RULES = new Set(["layer", "media", "supports", "container"]);

const dir = join(process.argv[2] ?? "dist", "assets");
const files = readdirSync(dir).filter((f) => f.endsWith(".css"));
const problems = [];

for (const file of files) {
  const root = postcss.parse(readFileSync(join(dir, file), "utf8"));
  root.walkAtRules((at) => {
    if (!ALLOWED_AT_RULES.has(at.name)) problems.push(`${file}: global @${at.name} ${at.params}`);
    if (at.name === "layer")
      for (const name of at.params.split(",").map((s) => s.trim()))
        if (!ALLOWED_LAYERS.has(name)) problems.push(`${file}: new layer "${name}"`);
  });
  root.walkRules((rule) => {
    let p = rule.parent;
    let layered = false;
    for (; p && p.type !== "root"; p = p.parent) if (p.type === "atrule" && p.name === "layer") layered = true;
    if (!layered) problems.push(`${file}: unlayered rule ${rule.selector}`);
    for (const s of rule.selectors)
      if (!s.startsWith(SCOPE)) problems.push(`${file}: unscoped selector ${s}`);
  });
}

if (files.length === 0) problems.push(`no CSS found in ${dir}`);
if (problems.length) {
  console.error("CSS isolation check failed:\n  " + problems.join("\n  "));
  process.exit(1);
}
console.log(`CSS isolation check passed (${files.join(", ")})`);
