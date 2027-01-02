// api — what js/api.js talks to: list, save and remove rows of the models
// below, for a signed-in admin (db/006). Only the models and columns named
// here can be touched. Rows belong to the env the call came from.
//
// Add an action of your own as another case, and the same one to
// localActions in the browser.

import { admin, json, requireAdmin, resolveEnv, start } from "../_shared/common.ts";

const MODELS: Record<string, string[]> = {
  categories: ["name", "slug", "position"],
  products: ["category_id", "name", "slug", "description", "price", "stock", "image", "position"],
  shipping_methods: ["name", "eta", "price", "free_over", "position"],
  makers: ["name", "slug", "bio", "image", "image_alt", "position", "published"],
  works: ["maker_id", "name", "slug", "kind", "medium", "size", "year", "price", "status", "description", "image", "image_alt", "position", "published"],
  projects: ["name"],
  tasks: ["project_id", "title", "status", "notes"],
};

Deno.serve(async (req) => {
  const body = await start(req);
  if (body instanceof Response) return body;
  const db = admin();
  const env = resolveEnv(req, body.env);
  const who = await requireAdmin(req, db, env);
  if (who instanceof Response) return who;

  const model = String(body.model);
  if (!Object.hasOwn(MODELS, model)) return json(req, 400, { error: "model" });
  const columns = MODELS[model];
  const shown = ["id", ...columns].join(",");

  switch (body.action) {
    case "list": {
      const { data, error } = await db.from(model).select(shown).eq("env", env).order("id");
      return error ? refused(req, error) : json(req, 200, { rows: data });
    }
    case "save": {
      const sent = (body.row ?? {}) as Record<string, unknown>;
      const row = Object.fromEntries(columns.filter((c) => sent[c] !== undefined).map((c) => [c, sent[c]]));
      const { data, error } = Number.isInteger(sent.id)
        ? await db.from(model).update(row).eq("id", sent.id).eq("env", env).select(shown).maybeSingle()
        : await db.from(model).insert({ ...row, env }).select(shown).single();
      if (error) return refused(req, error);
      return data ? json(req, 200, { row: data }) : json(req, 404, { error: "row", message: "That is no longer there." });
    }
    case "remove": {
      const { error } = await db.from(model).delete().eq("id", Number(body.id)).eq("env", env);
      return error ? refused(req, error) : json(req, 200, { ok: true });
    }
  }
  return json(req, 400, { error: "action" });
});

// `message` is shown to the person.
function refused(req: Request, error: { code?: string; message: string }): Response {
  console.error("api:", error.code, error.message);
  if (error.code === "23505") return json(req, 409, { error: "taken", message: "There is already one with that name." });
  if (/^2[23]/.test(error.code ?? "")) return json(req, 400, { error: "value", message: "One of those values can't be saved." });
  return json(req, 500, { error: "store" });
}
