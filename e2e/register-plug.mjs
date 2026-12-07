// Register the plug in a LOCAL CARE backend (same endpoint as Admin → Apps) and
// print the fixture facility IDs and the fixture users' product-knowledge permissions.
const API = "http://127.0.0.1:9000";
const call = async (m, p, t, b) => {
  const r = await fetch(API + p, {
    method: m,
    headers: { "Content-Type": "application/json", ...(t ? { Authorization: `Bearer ${t}` } : {}) },
    body: b ? JSON.stringify(b) : undefined,
  });
  return { s: r.status, d: await r.json().catch(() => null) };
};
const tok = async (u, p) => (await call("POST", "/api/v1/auth/login/", null, { username: u, password: p })).d.access;
const admin = await tok("admin", "admin");
const facs = (await call("GET", "/api/v1/facility/?limit=20", admin)).d.results.map((f) => ({ id: f.id, name: f.name }));
console.log(JSON.stringify(facs));
const main = facs.find((f) => f.name === "FACILITY WITH PATIENTS");
for (const u of ["care-fac-admin", "care-nurse"]) {
  const f = (await call("GET", `/api/v1/facility/${main.id}/`, await tok(u, "Ohcn@123"))).d;
  console.log(u, "can_write_product_knowledge (root):", (f.root_org_permissions || []).includes("can_write_product_knowledge"));
}
const reg = await call("POST", "/api/v1/plug_config/", admin, {
  slug: "care_product_normaliser_fe",
  meta: { url: "http://localhost:4173/assets/remoteEntry.js", name: "care_product_normaliser_fe" },
});
console.log("register plug:", reg.s);
