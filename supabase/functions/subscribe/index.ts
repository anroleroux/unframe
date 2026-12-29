// subscribe — an email address for the newsletter. Someone already on the
// list gets the same answer, so it can't be used to look addresses up.

import { admin, EMAIL, json, limit, resolveEnv, resolveSession, start, text, validToken } from "../_shared/common.ts";

Deno.serve(async (req) => {
  const body = await start(req);
  if (body instanceof Response) return body;
  if (text(body.website, 200)) return json(req, 200, { ok: true });      // honeypot

  const email = text(body.email, 320).toLowerCase();
  if (!validToken(body.token)) return json(req, 400, { error: "token" });
  if (!EMAIL.test(email)) return json(req, 400, { error: "fields" });

  const db = admin();
  const slow = await limit(req, db, "subscribe", body.token, 5, 600);
  if (slow) return slow;

  const env = resolveEnv(req, body.env);
  const { error } = await db.from("subscribers").upsert(
    { env, email, session_id: await resolveSession(db, req, body.token, env) },
    { onConflict: "env,email", ignoreDuplicates: true },
  );
  return error ? json(req, 500, { error: "store" }) : json(req, 200, { ok: true });
});
