// order — a cart becomes an order, and the buyer is sent to pay.
// The browser sends which products and how many; every price, the stock
// and the shipping come from the catalogue. The order is stored 'pending'
// and the gateway's page brings the buyer back to return_url/<reference>.
//
// The gateway is Paystack or PayFast: the PAYMENTS secret names it, or
// else the one whose keys are set. None for this env: 503.

import { admin, allowedOrigin, EMAIL, json, limit, resolveEnv, resolveSession, start, text, validToken } from "../_shared/common.ts";
import { newReference } from "../_shared/orders.ts";
import { payfast, paymentForm } from "../_shared/payfast.ts";
import { initialize, secretKey } from "../_shared/paystack.ts";

type Line = { product_id: number; quantity: number };

// One line per product, or null when anything is off.
function orderLines(raw: unknown): Line[] | null {
  if (!Array.isArray(raw) || raw.length < 1 || raw.length > 50) return null;
  const seen = new Set<unknown>();
  for (const l of raw) {
    if (!Number.isInteger(l?.product_id) || !Number.isInteger(l?.quantity) || l.quantity < 1 || l.quantity > 1000 || seen.has(l.product_id)) return null;
    seen.add(l.product_id);
  }
  return raw.map((l) => ({ product_id: l.product_id, quantity: l.quantity }));
}

function gatewayFor(env: number): "paystack" | "payfast" | null {
  const ready = { paystack: !!secretKey(env), payfast: !!payfast(env).id };
  const named = Deno.env.get("PAYMENTS");
  if (named === "paystack" || named === "payfast") return ready[named] ? named : null;
  return ready.paystack ? "paystack" : ready.payfast ? "payfast" : null;
}

Deno.serve(async (req) => {
  const body = await start(req);
  if (body instanceof Response) return body;
  if (text(body.website, 200)) return json(req, 400, { error: "fields" });      // honeypot

  const buyer = {
    name: text(body.name, 200), email: text(body.email, 320), address: text(body.address, 500),
    city: text(body.city, 200), postcode: text(body.postcode, 20),
  };
  if (!validToken(body.token)) return json(req, 400, { error: "token" });
  if (Object.values(buyer).some((v) => !v) || !EMAIL.test(buyer.email)) return json(req, 400, { error: "fields" });
  const lines = orderLines(body.items);
  if (!lines) return json(req, 400, { error: "items" });

  // back to this site only
  const origin = req.headers.get("origin") ?? "";
  let back: URL;
  try { back = new URL(text(body.return_url, 500)); } catch { return json(req, 400, { error: "return_url" }); }
  if (back.origin !== origin || !allowedOrigin(origin)) return json(req, 400, { error: "return_url" });

  const env = resolveEnv(req, body.env);
  const gateway = gatewayFor(env);
  if (!gateway) return json(req, 503, { error: "not_live" });

  const db = admin();
  const slow = await limit(req, db, "order", body.token, 10, 3600);
  if (slow) return slow;

  const { data: products, error: productsError } = await db.from("products").select("id, name, price, stock")
    .in("id", lines.map((l) => l.product_id)).eq("env", env);
  const { data: methods, error: methodsError } = await db.from("shipping_methods").select("id, name, price, free_over").eq("env", env);
  if (productsError || methodsError) return json(req, 500, { error: "store" });

  const byId = new Map(products.map((p) => [p.id, p]));
  const gone = lines.filter((l) => (byId.get(l.product_id)?.stock ?? 0) < l.quantity).map((l) => l.product_id);
  if (gone.length) return json(req, 409, { error: "unavailable", product_ids: gone });
  const method = methods.find((m) => m.id === body.shipping_method_id);
  if (methods.length && !method) return json(req, 400, { error: "shipping" });

  // in cents, so nothing is lost to rounding
  const cents = (n: number) => Math.round(Number(n) * 100);
  const subtotal = lines.reduce((sum, l) => sum + cents(byId.get(l.product_id)!.price) * l.quantity, 0);
  const free = method && method.free_over !== null && subtotal >= cents(method.free_over);
  const shipping = !method || free ? 0 : cents(method.price);
  const total = subtotal + shipping;
  if (total < 500) return json(req, 400, { error: "total" });                   // PayFast's least is R5

  const reference = newReference(env);
  const { data: order, error } = await db.from("orders").insert({
    env, session_id: await resolveSession(db, req, body.token, env), reference, gateway, ...buyer,
    shipping_method_id: method?.id ?? null, shipping_name: method?.name ?? "",
    subtotal: subtotal / 100, shipping: shipping / 100, total: total / 100,
  }).select("id").single();
  if (error) return json(req, 500, { error: "store" });
  const undo = () => db.from("orders").delete().eq("id", order.id);

  const { error: itemsError } = await db.from("order_items").insert(lines.map((l) => {
    const p = byId.get(l.product_id)!;
    return { order_id: order.id, product_id: p.id, title: p.name, quantity: l.quantity, price: p.price };
  }));
  if (itemsError) { await undo(); return json(req, 500, { error: "store" }); }

  const returnUrl = back.origin + back.pathname.replace(/\/$/, "") + "/" + reference;
  if (gateway === "payfast") {
    return json(req, 200, { reference, ...paymentForm(env, {
      reference, amount: (total / 100).toFixed(2), item: `Order ${order.id}`, name: buyer.name, email: buyer.email,
      returnUrl, cancelUrl: returnUrl + "?cancelled=1",
      notifyUrl: Deno.env.get("SUPABASE_URL") + "/functions/v1/payfast-notify",
    }) });
  }
  const pay = await initialize(env, { email: buyer.email, amountCents: total, reference, callbackUrl: returnUrl, orderId: order.id });
  if (!pay.ok || typeof pay.data.authorization_url !== "string") { await undo(); return json(req, 502, { error: "payment" }); }
  return json(req, 200, { reference, authorization_url: pay.data.authorization_url });
});
