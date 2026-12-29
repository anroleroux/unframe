// A stand-in Supabase project for test/online.js: the real edge functions,
// in front of a real Postgres through PostgREST, with sign-in and the
// outside services (Paystack, PayFast, IP lookup, email) faked.
//   deno run -A --import-map test/deno.json test/backend.ts PORT PGRST_PORT
import { createHmac } from "node:crypto";

const [port, pgrst] = Deno.args.map(Number);
const self = `http://localhost:${port}`;
const SECRET = "a-test-secret-that-is-32-bytes-long";
const b64 = (s: string) => btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
function jwt(claims: Record<string, unknown>) {
  const body = b64('{"alg":"HS256","typ":"JWT"}') + "." + b64(JSON.stringify(claims));
  return body + "." + createHmac("sha256", SECRET).update(body).digest("base64url");
}
const SERVICE = jwt({ role: "service_role" });

for (const [k, v] of Object.entries({
  SUPABASE_URL: self, SUPABASE_SERVICE_ROLE_KEY: SERVICE, IP_HASH_SALT: "salt",
  PAYSTACK_SECRET_KEY_TEST: "sk_test_x", PF_SANDBOX_MERCHANT_ID: "10000100", PF_SANDBOX_MERCHANT_KEY: "key", PF_SANDBOX_PASSPHRASE: "it's a pass",
})) Deno.env.set(k, v);

// the outside world
const charges = new Map<string, { amount: number; status: string }>();
const realFetch = globalThis.fetch;
globalThis.fetch = (async (input: Request | URL | string, init?: RequestInit) => {
  const url = String(input instanceof Request ? input.url : input);
  if (url.startsWith(self)) return realFetch(input, init);
  const reply = (data: unknown) => Response.json({ status: true, data });
  if (url.endsWith("/transaction/initialize")) {
    const t = JSON.parse(String(init!.body));
    charges.set(t.reference, { amount: t.amount, status: "abandoned" });
    return reply({ authorization_url: `${self}/pay?reference=${t.reference}&back=${encodeURIComponent(t.callback_url)}` });
  }
  if (url.includes("/transaction/verify/")) {
    const reference = decodeURIComponent(url.split("/").pop()!), c = charges.get(reference)!;
    return reply({ ...c, reference, currency: "ZAR", id: 7, fees: 100 });
  }
  if (url.includes("/eng/query/validate")) return new Response("VALID");
  return new Response("{}", { status: 503 });
}) as typeof fetch;

// the functions
const handlers: Record<string, (r: Request) => Response | Promise<Response>> = {};
const realServe = Deno.serve;
for (const f of Deno.readDirSync(new URL("../supabase/functions", import.meta.url))) {
  if (f.name.startsWith("_")) continue;
  // deno-lint-ignore no-explicit-any
  (Deno as any).serve = (h: any) => { handlers[f.name] = h; };
  await import(new URL(`../supabase/functions/${f.name}/index.ts`, import.meta.url).href);
}

realServe({ port, hostname: "127.0.0.1", onListen: () => console.log("ready") }, async (req) => {
  const url = new URL(req.url), open = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*" };
  if (url.pathname.startsWith("/functions/v1/")) return handlers[url.pathname.split("/")[3]](req);
  if (req.method === "OPTIONS") return new Response("ok", { headers: open });
  if (url.pathname === "/pay") {            // the buyer pays on the gateway's page
    const reference = url.searchParams.get("reference")!;
    if (!url.searchParams.has("cancel")) charges.get(reference)!.status = "success";
    return Response.redirect(url.searchParams.get("back") + "?trxref=x&reference=" + reference, 302);
  }
  if (url.pathname.startsWith("/rest/v1/")) {
    const token = (req.headers.get("authorization") ?? "").replace("Bearer ", "");
    const headers = new Headers(req.headers);
    headers.delete("authorization"); headers.delete("host");
    if (token === SERVICE) headers.set("authorization", "Bearer " + SERVICE);
    const res = await realFetch(`http://localhost:${pgrst}/${url.pathname.slice(9)}${url.search}`, { method: req.method, headers, body: req.body });
    const out = new Headers(res.headers);
    for (const [k, v] of Object.entries(open)) out.set(k, v);
    return new Response(res.body, { status: res.status, headers: out });
  }
  const say = (status: number, body: unknown) => Response.json(body, { status, headers: open });
  if (url.pathname === "/auth/v1/user") {
    const claims = (req.headers.get("authorization") ?? "").split(".")[1];
    try { const c = JSON.parse(atob(claims)); if (c.email) return say(200, { id: "1", aud: "authenticated", email: c.email }); } catch { /* not a person */ }
    return say(401, { code: "bad_jwt", message: "no" });
  }
  if (url.pathname === "/auth/v1/token") {
    const b = await req.json();
    if (b.refresh_token) return say(200, { access_token: jwt({ email: b.refresh_token, n: Math.random() }), refresh_token: b.refresh_token, expires_in: 3600 });
    if (b.password !== "correct horse") return say(400, { error_code: "invalid_credentials" });
    return say(200, { access_token: jwt({ email: b.email }), refresh_token: b.email, expires_in: 3600 });
  }
  return say(200, {});
});
