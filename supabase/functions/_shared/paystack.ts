// ============================================================
//  Paystack, for `order`, `payment` and `paystack-webhook`.
//  Staging (env 0) uses the TEST secret key and production (env 1) the
//  LIVE one, so a staging checkout can never take real money.
//  Secrets: PAYSTACK_SECRET_KEY_TEST, PAYSTACK_SECRET_KEY_LIVE.
// ============================================================

import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { settleOrder } from "./orders.ts";

const API = "https://api.paystack.co";

// The secret key for an env, or "" when it is missing or is the wrong
// kind (a live key configured for staging is refused, not used).
export function secretKey(env: number): string {
  const key = Deno.env.get(env === 1 ? "PAYSTACK_SECRET_KEY_LIVE" : "PAYSTACK_SECRET_KEY_TEST") ?? "";
  return key.startsWith(env === 1 ? "sk_live_" : "sk_test_") ? key : "";
}

export type Reply = { ok: boolean; data: Record<string, unknown>; message?: string };

export async function call(env: number, method: string, path: string, body?: unknown): Promise<Reply> {
  const key = secretKey(env);
  if (!key) return { ok: false, data: { message: "no key" } };
  try {
    const res = await fetch(API + path, {
      method,
      headers: { "Authorization": `Bearer ${key}`, "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
    });
    const out = await res.json().catch(() => ({}));
    return {
      ok: res.ok && out.status === true,
      data: (out.data ?? {}) as Record<string, unknown>,
      message: typeof out.message === "string" ? out.message : undefined,
    };
  } catch {
    return { ok: false, data: {} };
  }
}

// Start a transaction; the buyer pays on Paystack's page at
// data.authorization_url and comes back to callbackUrl?reference=…
export function initialize(env: number, t: {
  email: string; amountCents: number; reference: string; callbackUrl: string; orderId: number;
  split?: Record<string, unknown>;      // a marketplace's shares: paystack_split.ts
}): Promise<Reply> {
  return call(env, "POST", "/transaction/initialize", {
    ...(t.split ? { split: t.split } : {}),
    email: t.email,
    amount: t.amountCents,
    currency: "ZAR",
    reference: t.reference,
    callback_url: t.callbackUrl,
    metadata: {
      order_id: t.orderId,
      env,
      // Paystack's Cancel returns here too, so the page can say so
      cancel_action: t.callbackUrl + (t.callbackUrl.includes("?") ? "&" : "?") + "reference=" + encodeURIComponent(t.reference),
    },
  });
}

export function verify(env: number, reference: string): Promise<Reply> {
  return call(env, "GET", "/transaction/verify/" + encodeURIComponent(reference));
}

// A transaction Paystack says succeeded → settle the order. Returns its
// status, or null when it isn't ours or the charge didn't succeed.
export async function settle(db: SupabaseClient, tx: Record<string, unknown>): Promise<string | null> {
  if (tx.status !== "success" || typeof tx.reference !== "string") return null;
  return await settleOrder(db, {
    reference: tx.reference,
    cents: Number(tx.amount),
    currency: String(tx.currency ?? ""),
    gatewayId: String(tx.id ?? ""),
    fees: typeof tx.fees === "number" ? tx.fees : null,
    paidAt: typeof tx.paid_at === "string" ? tx.paid_at : null,
  });
}

// The env whose secret key signed this webhook body, or null.
// Paystack signs with HMAC-SHA512 of the raw body, hex, in
// x-paystack-signature.
export async function signedBy(raw: string, signature: string): Promise<number | null> {
  for (const env of [1, 0]) {
    const key = secretKey(env);
    if (!key) continue;
    const k = await crypto.subtle.importKey(
      "raw", new TextEncoder().encode(key), { name: "HMAC", hash: "SHA-512" }, false, ["sign"],
    );
    const mac = new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(raw)));
    const hex = Array.from(mac).map((b) => b.toString(16).padStart(2, "0")).join("");
    if (sameText(hex, signature.toLowerCase())) return env;
  }
  return null;
}

function sameText(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
