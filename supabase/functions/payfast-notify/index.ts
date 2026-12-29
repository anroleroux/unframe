// payfast-notify — PayFast's own notice of a payment (its ITN), and the
// only thing that marks a PayFast order paid. The order says which env,
// so which merchant and passphrase, to check it with; then the signature,
// the merchant and PayFast's own confirmation must all agree. The amount
// is checked when the order is settled.

import { admin } from "../_shared/common.ts";
import { REFERENCE, settleOrder } from "../_shared/orders.ts";
import { genuine } from "../_shared/payfast.ts";

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("method", { status: 405 });
  const raw = await req.text();
  const sent = Object.fromEntries(new URLSearchParams(raw));
  if (!REFERENCE.test(sent.m_payment_id ?? "")) return new Response("ok");

  const db = admin();
  const { data: order, error } = await db.from("orders").select("env, gateway").eq("reference", sent.m_payment_id).maybeSingle();
  if (error) return new Response("store", { status: 500 });
  if (!order || order.gateway !== "payfast") return new Response("ok");
  if (!await genuine(order.env, raw)) return new Response("not genuine", { status: 400 });
  if (sent.payment_status !== "COMPLETE") return new Response("ok");

  try {
    await settleOrder(db, {
      reference: sent.m_payment_id, cents: Math.round(Number(sent.amount_gross) * 100), currency: "ZAR",
      gatewayId: sent.pf_payment_id ?? "", fees: Math.round(Math.abs(Number(sent.amount_fee ?? 0)) * 100), paidAt: null,
    });
  } catch {
    return new Response("store", { status: 500 });      // PayFast will send it again
  }
  return new Response("ok");
});
