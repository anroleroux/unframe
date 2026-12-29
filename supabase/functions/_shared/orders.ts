// ============================================================
//  Settling an order, whichever gateway took the money, and the receipt.
// ============================================================

import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { sendEmail, tellOwner } from "./email.ts";

const SHOP = "Your Shop";

// What order references look like: the env, then a random id.
export const REFERENCE = /^order-[01]-[0-9a-f-]{36}$/;
export function newReference(env: number): string { return `order-${env}-${crypto.randomUUID()}`; }

// Once: a second notice for the same order changes nothing. When it is
// paid the buyer gets a receipt and the owner a note; when it needs a
// person, the owner hears that instead.
export async function settleOrder(db: SupabaseClient, p: {
  reference: string; cents: number; currency: string; gatewayId: string; fees: number | null; paidAt: string | null;
}): Promise<string | null> {
  const { data, error } = await db.rpc("mark_order_paid", {
    p_reference: p.reference, p_amount: p.cents, p_currency: p.currency,
    p_gateway_id: p.gatewayId, p_fees: p.fees, p_paid_at: p.paidAt,
  });
  if (error) throw error;
  if (data) await emailOrder(db, p.reference).catch((e) => console.error("order email:", e));
  return data as string | null;
}

async function emailOrder(db: SupabaseClient, reference: string): Promise<void> {
  // claim it: the webhook and the buyer's return may both get here
  const { data: order } = await db.from("orders").update({ emailed_at: new Date().toISOString() })
    .eq("reference", reference).is("emailed_at", null).neq("status", "pending").select("*").maybeSingle();
  if (!order) return;
  const { data: items } = await db.from("order_items").select("title, quantity, price").eq("order_id", order.id);
  const lines = (items ?? []).map((i) => `${i.quantity} × ${i.title}: ${rand(i.price * i.quantity)}`);
  const body = [...lines, `Shipping (${order.shipping_name}): ${rand(order.shipping)}`, `Total: ${rand(order.total)}`, "",
    order.name, order.address, order.city, order.postcode].join("\n");

  if (order.status !== "paid") {
    await tellOwner(order.env, { subject: `Order ${order.id} needs you: ${order.status}`, replyTo: order.email,
      text: `The payment went through but the order is "${order.status}".\n\n${body}\n${order.email}` });
    return;
  }
  await sendEmail(order.env, { to: order.email, subject: `Your ${SHOP} order ${order.id}`,
    text: `Thank you, ${order.name}. Your order is paid.\n\n${body}`, html: receiptHtml(order, items ?? []) });
  await tellOwner(order.env, { subject: `Order ${order.id}: ${rand(order.total)}`, text: `${body}\n${order.email}`, replyTo: order.email });
}

function rand(n: number): string {
  return "R" + Number(n).toFixed(2).replace(/\B(?=(\d{3})+\.)/g, ",");
}

function html(s: unknown): string {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

// A table with inline styles: what email programs understand.
export function receiptHtml(
  // deno-lint-ignore no-explicit-any
  order: any, items: { title: string; quantity: number; price: number }[],
): string {
  const row = (a: string, b: string, bold = false) =>
    `<tr${bold ? ' style="font-weight:bold"' : ""}><td style="padding:8px 0;border-bottom:1px solid #e5e5e5">${a}</td>` +
    `<td align="right" style="padding:8px 0;border-bottom:1px solid #e5e5e5">${b}</td></tr>`;
  return `<!DOCTYPE html><html><body style="margin:0;padding:24px;background:#f4f5f7;font-family:Arial,sans-serif;color:#1b1f24">
<table role="presentation" width="100%" style="max-width:560px;margin:0 auto;padding:28px;background:#fff;border-radius:8px">
<tr><td>
<h1 style="margin:0 0 4px;font-size:22px">Thank you, ${html(order.name)}</h1>
<p style="margin:0 0 20px;color:#555">Order ${html(order.id)} is confirmed and paid.</p>
<table role="presentation" width="100%" cellspacing="0" style="font-size:15px">
${items.map((i) => row(`${html(i.quantity)} × ${html(i.title)}`, rand(i.price * i.quantity))).join("\n")}
${row(`Shipping: ${html(order.shipping_name)}`, Number(order.shipping) ? rand(order.shipping) : "Free")}
${row("Total paid", rand(order.total), true)}
</table>
<p style="margin:20px 0 0;color:#555">${[order.address, order.city, order.postcode].map(html).join("<br>")}</p>
<p style="margin:20px 0 0;color:#555;font-size:13px">Questions? Reply to this email. ${html(SHOP)}</p>
</td></tr></table></body></html>`;
}
