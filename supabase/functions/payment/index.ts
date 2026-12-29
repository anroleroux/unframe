// payment — the buyer is back from the gateway: how did it go?
// Paystack is asked directly, so the page can confirm at once; PayFast
// only tells payfast-notify, so the order's own status is the answer.
// Says only the outcome, never the order's details:
//   { status: "paid" | "oversold" | "mismatch" | "processing" | "pending" | "unpaid" }

import { admin, json, limit, start, text } from "../_shared/common.ts";
import { REFERENCE } from "../_shared/orders.ts";
import { settle, verify } from "../_shared/paystack.ts";

const STILL_GOING = ["ongoing", "pending", "processing", "queued"];

Deno.serve(async (req) => {
  const body = await start(req);
  if (body instanceof Response) return body;
  const reference = text(body.reference, 100);
  if (!REFERENCE.test(reference)) return json(req, 400, { error: "reference" });

  const db = admin();
  const slow = await limit(req, db, "payment", null, 60, 600);
  if (slow) return slow;

  const { data: order } = await db.from("orders").select("env, status, gateway").eq("reference", reference).maybeSingle();
  if (!order) return json(req, 404, { error: "order" });
  if (order.status !== "pending" || order.gateway !== "paystack") return json(req, 200, { status: order.status });

  const tx = await verify(order.env, reference);
  if (!tx.ok) return json(req, 502, { error: "paystack" });
  if (tx.data.status !== "success") {
    return json(req, 200, { status: STILL_GOING.includes(String(tx.data.status)) ? "processing" : "unpaid" });
  }
  try {
    return json(req, 200, { status: await settle(db, tx.data) });
  } catch {
    return json(req, 500, { error: "store" });
  }
});
