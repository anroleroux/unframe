// track-visit — one page view per load, against the browser's session.
// Bots are dropped first; nothing raw about the visitor is stored.

import { admin, json, limit, resolveEnv, resolveSession, start, text, validToken } from "../_shared/common.ts";

const BOT = /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|embedly|whatsapp|telegram|discord|slack|curl|wget|python|go-http/i;

Deno.serve(async (req) => {
  const body = await start(req);
  if (body instanceof Response) return body;
  if (BOT.test(req.headers.get("user-agent") ?? "")) return json(req, 200, { ok: true, bot: true });
  if (!validToken(body.token)) return json(req, 400, { error: "token" });

  const db = admin();
  const slow = await limit(req, db, "visit", null, 60, 60);
  if (slow) return slow;

  const env = resolveEnv(req, body.env);
  const { error } = await db.from("page_views").insert({
    env, session_id: await resolveSession(db, req, body.token, env),
    page: text(body.page, 300) || "/",
    referrer: text(body.referrer, 500) || null,
  });
  return error ? json(req, 500, { error: "store" }) : json(req, 200, { ok: true });
});
