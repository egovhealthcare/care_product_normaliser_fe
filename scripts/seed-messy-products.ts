// Seed messy product knowledge entries into a LOCAL CARE backend for testing.
//
//   npm run seed -- --facility <uuid> --other-facility <uuid>
//
// Options (all optional):
//   --api             Backend base URL (default http://127.0.0.1:9000). Must be localhost.
//   --facility        Facility to fill with messy names (default: first facility listed).
//   --other-facility  Second facility for the scope check (default: second facility listed).
//   --user/--password       Facility admin login (default care-fac-admin / Ohcn@123).
//   --admin/--admin-password Superuser login for the instance-wide row (default admin / admin).
//   --bulk N          Also create N generated messy names (e.g. 450) to test multi-page scans.
//
// Refuses to run against anything other than localhost.

import { parseArgs } from "node:util";

const { values: args } = parseArgs({
  options: {
    api: { type: "string", default: "http://127.0.0.1:9000" },
    facility: { type: "string" },
    "other-facility": { type: "string" },
    user: { type: "string", default: "care-fac-admin" },
    password: { type: "string", default: "Ohcn@123" },
    admin: { type: "string", default: "admin" },
    "admin-password": { type: "string", default: "admin" },
    bulk: { type: "string", default: "0" },
  },
});

const api = args.api.replace(/\/$/, "");
const host = new URL(api).hostname;
if (!["localhost", "127.0.0.1", "0.0.0.0", "::1"].includes(host)) {
  console.error(`Refusing to seed ${api}: local backends only.`);
  process.exit(1);
}

// Real-world shapes taken from a read-only look at staging names. The first
// two pairs normalise to the same name, so they show up as possible duplicates.
const MESSY_NAMES = [
  "PARACETAMOL 500MG TAB",
  "Paracetamol 500 mg Tablet",
  "TAB PANTOPRAZOLE 40 MG",
  "tab pantoprazole 40mg",
  "  amoxicillin+clavulanic acid 625mg tabs.",
  "ORS powder 21.8GM",
  "Paracetamol 250mg / 5ml syp",
  "Inj. Ceftriaxone 1gm",
  "vitamin b12 1000MCG inj",
  "Povidone iodine 5 % oint.",
  "INJ ETOMIDATE EMULSION 2MG/ML",
  "Erythropoietin Injection 10000 Iu/Ml",
  "Xylometazoline Nasal Drops 0. 1 %",
  "Ketoconazole Cream 1 % w/w 15 gm",
  "MOXIFLOXACIN EYE OINTMENT 0.5 %W/W 5GM",
  "Gamma Benzene Hexa Cloride Lotion 1% W/V,",
  "Terbutaline Sulphate + Bromhexine + Guaifenesin SYR 1.25 mg + 60 ml",
  "Cap Omeprazole 20 mg +Domperidone 10 mg",
  "PREDNISOLONE SODIUM PHOSPHATE ORAL DROPS 15mg/5ml",
  "n-acetylcysteine tablet 600 mg",
  "Atropine Injection 0.6 milligram",
  "Phenytoin Sodium Syrup 25mg/5ml 60ml Bottle(25 Mg/ 5Ml)",
  "TAB TRAMADOL + PCM",
  "Glycopyrrolate  Injection 0.2 mg/ml",
  "AMBROXOL HCL SYP",
  "IRON AND FOLIC ACID TAB",
  "co-trimoxazole tab",
  "Sterile Hypodermic Needles 26G 1/2 Inch Needle 1x1",
  "Arnica montana Q (Mother Tincture)",
  "Cotton  roll 500 GMS",
];

const BASE_UNIT = { code: "{tbl}", system: "http://unitsofmeasure.org", display: "tablets" };
const RUN = Date.now().toString(36);

type Json = Record<string, unknown>;

async function call(method: string, path: string, token: string | null, body?: Json) {
  const res = await fetch(`${api}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status} ${JSON.stringify(data)}`);
  return data as Json;
}

const login = async (username: string, password: string) =>
  (await call("POST", "/api/v1/auth/login/", null, { username, password })).access as string;

const slugValue = (name: string, i: number) =>
  `seed-${RUN}-${i}-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`
    .slice(0, 50)
    .replace(/[-_]+$/, "");

const productBody = (name: string, i: number, facility?: string): Json => ({
  ...(facility ? { facility } : {}),
  slug_value: slugValue(name, i),
  status: "active",
  product_type: /needle|cotton/i.test(name) ? "consumable" : "medication",
  name,
  base_unit: BASE_UNIT,
});

async function main() {
  const adminToken = await login(args.admin, args["admin-password"]);
  let facility = args.facility;
  let other = args["other-facility"];
  if (!facility || !other) {
    const list = (await call("GET", "/api/v1/facility/?limit=2", adminToken)).results as Json[];
    facility ??= list[0]?.id as string;
    other ??= list[1]?.id as string;
  }
  if (!facility || !other) throw new Error("Need two facilities; pass --facility and --other-facility.");

  const token = await login(args.user, args.password);
  for (const [i, name] of MESSY_NAMES.entries()) {
    await call("POST", "/api/v1/product_knowledge/", token, productBody(name, i, facility));
  }
  console.log(`Created ${MESSY_NAMES.length} messy products in facility ${facility}`);

  // Unique, all-caps names with a glued unit and a TAB abbreviation, so every one changes.
  const bulk = Number(args.bulk);
  const bulkNames = Array.from({ length: bulk }, (_, n) => `BULK ${RUN} ITEM ${n} ${n + 1}MG TAB`);
  for (let i = 0; i < bulkNames.length; i += 8) {
    await Promise.all(
      bulkNames
        .slice(i, i + 8)
        .map((name, j) =>
          call("POST", "/api/v1/product_knowledge/", token, productBody(name, 1000 + i + j, facility)),
        ),
    );
  }
  if (bulk) console.log(`Created ${bulk} bulk products in facility ${facility}`);

  // Must never appear in a scan of `facility`.
  const instanceName = `INSTANCE WIDE PCM 500MG TAB ${RUN}`;
  await call("POST", "/api/v1/product_knowledge/", adminToken, productBody(instanceName, 900));
  console.log(`Created instance-wide product "${instanceName}"`);

  const otherName = `OTHER FACILITY PCM 500MG TAB ${RUN}`;
  await call("POST", "/api/v1/product_knowledge/", adminToken, productBody(otherName, 901, other));
  console.log(`Created "${otherName}" in other facility ${other}`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
