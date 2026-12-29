// ============================================================
//  PayFast, for `order` and `payfast-notify`. Staging (env 0) uses the
//  sandbox and production (env 1) the live site.
//  Secrets: PF_MERCHANT_ID, PF_MERCHANT_KEY, PF_PASSPHRASE, and the same
//  three as PF_SANDBOX_… from your own sandbox account.
// ============================================================

import { createHash } from "node:crypto";

export function payfast(env: number) {
  const get = (name: string) => (Deno.env.get((env === 1 ? "PF_" : "PF_SANDBOX_") + name) ?? "").trim();
  const host = env === 1 ? "https://www.payfast.co.za" : "https://sandbox.payfast.co.za";
  return { id: get("MERCHANT_ID"), key: get("MERCHANT_KEY"), passphrase: get("PASSPHRASE"), host };
}

// As PHP's urlencode: spaces as +, capitals in the hex.
function encode(value: string): string {
  return encodeURIComponent(value).replace(/%20/g, "+")
    .replace(/[!'()*~]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase());
}

// The signature covers the fields in the order they are sent.
export function sign(pairs: [string, string][], passphrase: string): string {
  const all = passphrase ? [...pairs, ["passphrase", passphrase] as [string, string]] : pairs;
  return createHash("md5").update(all.map(([k, v]) => `${k}=${encode(v)}`).join("&")).digest("hex");
}

// What the browser posts to PayFast's payment page. PayFast signs values
// trimmed and leaves out empty ones, so they are trimmed and left out here.
export function paymentForm(env: number, o: {
  reference: string; amount: string; item: string; name: string; email: string;
  returnUrl: string; cancelUrl: string; notifyUrl: string;
}) {
  const pf = payfast(env);
  const [first, ...rest] = o.name.trim().split(/\s+/);
  const pairs = ([
    ["merchant_id", pf.id], ["merchant_key", pf.key],
    ["return_url", o.returnUrl], ["cancel_url", o.cancelUrl], ["notify_url", o.notifyUrl],
    ["name_first", first.slice(0, 100)], ["name_last", rest.join(" ").slice(0, 100)], ["email_address", o.email],
    ["m_payment_id", o.reference], ["amount", o.amount], ["item_name", o.item.slice(0, 100)],
  ] as [string, string][]).map(([k, v]) => [k, v.trim()] as [string, string]).filter(([, v]) => v);
  return {
    process_url: pf.host + "/eng/process",
    fields: { ...Object.fromEntries(pairs), signature: sign(pairs, pf.passphrase) },
  };
}

// Is this notice really PayFast's? Its signature must match, it must be
// for this merchant, and PayFast itself must confirm what it sent.
export async function genuine(env: number, raw: string): Promise<boolean> {
  const pf = payfast(env);
  const pairs = [...new URLSearchParams(raw)] as [string, string][];
  const sent = Object.fromEntries(pairs);
  if (!pf.id || sent.merchant_id !== pf.id) return false;
  if (sign(pairs.filter(([k]) => k !== "signature"), pf.passphrase) !== (sent.signature ?? "").toLowerCase()) return false;
  try {
    const res = await fetch(pf.host + "/eng/query/validate", {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: raw,
      signal: AbortSignal.timeout(10000),
    });
    return (await res.text()).trim() === "VALID";
  } catch {
    return false;
  }
}
