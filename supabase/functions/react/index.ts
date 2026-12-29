// react — applause for a page. With a reaction (1 to 3) it counts one;
// either way it answers { counts: { "1": n, … } }.

import { admin, json, limit, resolveEnv, resolveSession, start, text, validToken } from "../_shared/common.ts";

Deno.serve(async (req) => {
  const body = await start(req);
  if (body instanceof Response) return body;
  const db = admin();
  const env = resolveEnv(req, body.env);
  const page = text(body.page, 300) || "/";
  const counts = async () => {
    const { data } = await db.rpc("reaction_counts", { p_page: page, p_env: env });
    return Object.fromEntries((data ?? []).map((r: { reaction: number; count: number }) => [r.reaction, Number(r.count)]));
  };

  if (body.reaction !== undefined) {
    if (!validToken(body.token) || ![1, 2, 3].includes(body.reaction as number)) return json(req, 400, { error: "fields" });
    // the counts come with the refusal too, so the page can correct itself
    if (await limit(req, db, "react", body.token, 20, 60)) return json(req, 429, { error: "rate", counts: await counts() });
    const { error } = await db.from("reactions").insert({
      env, page, reaction: body.reaction, session_id: await resolveSession(db, req, body.token, env),
    });
    if (error) return json(req, 500, { error: "store" });
  }
  return json(req, 200, { counts: await counts() });
});
