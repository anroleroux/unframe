// paystack-webhook — Paystack's own notice of a payment. Set this
// function's URL as the webhook on both the Test and the Live side of
// Paystack's dashboard. The signature says which key, so which env, sent
// it. 401 to anything unsigned; 500 makes Paystack try again.

import { admin } from "../_shared/common.ts";
import { settle, signedBy } from "../_shared/paystack.ts";

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("method", { status: 405 });
  const raw = await req.text();
  const env = await signedBy(raw, req.headers.get("x-paystack-signature") ?? "");
  if (env === null) return new Response("signature", { status: 401 });

  let event: { event?: string; data?: Record<string, unknown> };
  try { event = JSON.parse(raw); } catch { return new Response("json", { status: 400 }); }
  if (event.event !== "charge.success" || !event.data) return new Response("ok");

  const db = admin();
  const { data: order, error } = await db.from("orders").select("env")
    .eq("reference", String(event.data.reference ?? "")).maybeSingle();
  if (error) return new Response("store", { status: 500 });
  if (!order || order.env !== env) return new Response("ok");       // not ours, or signed by the other env's key
  try {
    await settle(db, event.data);
  } catch {
    return new Response("store", { status: 500 });
  }
  return new Response("ok");
});
