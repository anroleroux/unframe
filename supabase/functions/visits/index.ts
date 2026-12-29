// visits — one page's views per week, for the sparkline: { series, total }.

import { admin, json, resolveEnv, start, text } from "../_shared/common.ts";

Deno.serve(async (req) => {
  const body = await start(req);
  if (body instanceof Response) return body;
  const { data, error } = await admin().rpc("visits_weekly", {
    p_page: text(body.page, 300) || "/", p_env: resolveEnv(req, body.env),
  });
  if (error) return json(req, 500, { error: "store" });
  const series = (data ?? []).map((r: { week: string; views: number }) => ({ week: r.week, views: Number(r.views) }));
  return json(req, 200, { series, total: series.reduce((sum: number, r: { views: number }) => sum + r.views, 0) });
});
