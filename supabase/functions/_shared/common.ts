// ============================================================
//  Shared by every function: CORS, the service-role client, which env a
//  call belongs to, IP hashing, rate limits, sessions, and admins.
//  Deployed with the CLI, which bundles _shared; the dashboard's editor
//  does not, so there paste what a function needs into it.
// ============================================================

import { createClient, SupabaseClient } from "npm:@supabase/supabase-js@2";

// The sites that may call the functions, and which env each is: 0 staging,
// 1 production, null where the address can't tell (then the build's own
// stamp decides). Add a new domain here, and redeploy, BEFORE pointing DNS
// at it.
const ORIGINS: Record<string, number | null> = {
  "https://example.com": 1,
  "https://www.example.com": 1,
  "https://staging.example.com": 0,
  "http://localhost:8000": 0,
};

export function allowedOrigin(origin: string): boolean {
  return origin in ORIGINS;
}

export function cors(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") ?? "";
  return {
    ...(allowedOrigin(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type",
    "Vary": "Origin",
  };
}

export function json(req: Request, status: number, body: unknown, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors(req), "Content-Type": "application/json", ...extra },
  });
}

export type Body = Record<string, unknown>;

// Every function starts the same way: answer the preflight, take only
// POST, and read the JSON. A Response back means it is already answered.
export async function start(req: Request): Promise<Body | Response> {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  if (req.method !== "POST") return json(req, 405, { error: "method" });
  try {
    const body = await req.json();
    if (body && typeof body === "object" && !Array.isArray(body)) return body;
  } catch { /* not JSON */ }
  return json(req, 400, { error: "json" });
}

// 429 when any of the keys is over its limit, else null.
export async function limit(
  req: Request, db: SupabaseClient, name: string, token: unknown, max: number, windowSeconds: number,
): Promise<Response | null> {
  const keys = [`${name}:${await hashIp(clientIp(req))}`];
  if (validToken(token)) keys.push(`${name}:sess:${token}`);
  const wait = await rateLimited(db, keys, max, windowSeconds);
  return wait ? json(req, 429, { error: "rate" }, { "Retry-After": String(wait) }) : null;
}

export function admin(): SupabaseClient {
  return createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });
}

// Server-trusted origin first; the build stamp only where the origin
// can't tell staging from production. Anything unexpected is staging.
export function resolveEnv(req: Request, claimed: unknown): number {
  const known = ORIGINS[req.headers.get("origin") ?? ""];
  if (known === 0 || known === 1) return known;
  return claimed === 1 ? 1 : 0;
}

export function clientIp(req: Request): string {
  return (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "0.0.0.0";
}

export async function hashIp(ip: string): Promise<string> {
  const data = new TextEncoder().encode((Deno.env.get("IP_HASH_SALT") ?? "") + ip);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Fixed-window counter in Postgres. Fails open: a broken limiter
// must not block real visitors.
export async function rateLimited(
  db: SupabaseClient, keys: string[], limit: number, windowSeconds: number,
): Promise<number> {
  for (const key of keys) {
    const { data, error } = await db.rpc("rate_limit_hit", {
      p_key: key, p_limit: limit, p_window_seconds: windowSeconds,
    });
    if (error || !data?.[0]) continue;
    if (!data[0].allowed) return data[0].retry_after || windowSeconds;
  }
  return 0;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function validToken(token: unknown): token is string {
  return typeof token === "string" && UUID.test(token);
}

// Find the browser's session by token, creating a minimal one on
// first sight (geolocated once, then), and return its id.
export async function resolveSession(
  db: SupabaseClient, req: Request, token: string, env: number,
): Promise<number> {
  const { data: found } = await db.from("sessions").select("id").eq("token", token).maybeSingle();
  if (found) {
    await db.from("sessions").update({ last_seen: new Date().toISOString() }).eq("id", found.id);
    return found.id;
  }
  const geo = await geolocate(clientIp(req));
  const { data, error } = await db.from("sessions").insert({
    token, env, ip_hash: await hashIp(clientIp(req)), user_agent: (req.headers.get("user-agent") ?? "").slice(0, 400), ...geo,
  }).select("id").single();
  if (error) {
    // lost a race with a parallel first request from the same browser
    const { data: again } = await db.from("sessions").select("id").eq("token", token).single();
    return again!.id;
  }
  return data.id;
}

async function geolocate(ip: string): Promise<Record<string, unknown>> {
  try {
    const res = await fetch(`https://ipapi.co/${ip}/json/`, { signal: AbortSignal.timeout(2000) });
    if (!res.ok) return {};
    const g = await res.json();
    if (g.error) return {};
    return {
      country: g.country_code ?? null, continent: g.continent_code ?? null, city: g.city ?? null,
      latitude: g.latitude ?? null, longitude: g.longitude ?? null,
      timezone: g.timezone ?? null, asorg: g.org ?? null,
    };
  } catch {
    return {};
  }
}

// Trimmed text, clamped; "" when missing.
export function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// The signed-in caller, when they are an admin of this env; otherwise the
// Response to send: 401 not signed in, 403 not an admin.
export async function requireAdmin(req: Request, db: SupabaseClient, env: number): Promise<{ email: string } | Response> {
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer /i, "");
  const { data } = await db.auth.getUser(token);
  const email = data?.user?.email?.toLowerCase();
  if (!email) return json(req, 401, { error: "signin" });
  const { data: row } = await db.from("admins").select("id").eq("env", env).eq("email", email).maybeSingle();
  return row ? { email } : json(req, 403, { error: "admin" });
}
