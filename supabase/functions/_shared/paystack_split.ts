// ============================================================
//  Paystack split payments, for a marketplace: each seller's share of a
//  sale is settled straight to their own bank account, and you keep a
//  commission. Not used by the starter's `order`; to use it, give every
//  seller a subaccount and pass buildSplit(…) to initialize({ split }).
//    1. listBanks() for the seller to pick theirs
//    2. createSubaccount(); keep the code, per env (test and live differ)
//    3. at checkout: share = their lines' cents × (1 − commission)
//    4. deactivateSubaccount() when they change bank account
//  Refuse the sale when a seller has no subaccount, or their share lands
//  with you to pay on by hand.
// ============================================================

import { call } from "./paystack.ts";

export type Share = { subaccount: string; share: number };      // share in cents

// Paystack's fee is carried by every party in proportion.
export function buildSplit(shares: Share[]): Record<string, unknown> | undefined {
  if (!shares.length) return undefined;
  return { type: "flat", currency: "ZAR", bearer_type: "all-proportional", subaccounts: shares };
}

export async function listBanks(env: number): Promise<{ name: string; code: string }[] | null> {
  const res = await call(env, "GET", "/bank?country=south%20africa&currency=ZAR&perPage=100");
  if (!res.ok || !Array.isArray(res.data)) return null;
  return (res.data as Record<string, unknown>[])
    .filter((b) => b.active !== false && typeof b.name === "string" && typeof b.code === "string")
    .map((b) => ({ name: b.name as string, code: b.code as string }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

// `message` says why when there is no code.
export async function createSubaccount(env: number, s: {
  name: string; bankCode: string; accountNumber: string; commission: number;     // commission 0.1 = 10%
}): Promise<{ code: string | null; message?: string }> {
  const res = await call(env, "POST", "/subaccount", {
    business_name: s.name, settlement_bank: s.bankCode, account_number: s.accountNumber,
    percentage_charge: s.commission * 100,
  });
  const code = res.data.subaccount_code;
  return res.ok && typeof code === "string" ? { code } : { code: null, message: res.message ?? "paystack" };
}

export async function deactivateSubaccount(env: number, code: string): Promise<void> {
  await call(env, "PUT", "/subaccount/" + encodeURIComponent(code), { active: false });
}
