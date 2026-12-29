// image — take a picture from a signed-in admin and keep it: at most
// WIDTH px wide, re-encoded as JPEG (which drops the photo's location and
// camera details), under a fresh name so no cache serves an old one.
// multipart/form-data: file, env. Answers { image: its public URL }.

import { Image } from "https://deno.land/x/imagescript@1.3.0/mod.ts";
import { admin, cors, json, requireAdmin, resolveEnv } from "../_shared/common.ts";
import { shrink } from "../_shared/shrink.ts";

const WIDTH = 1200;
const QUALITY = 88;
const MAX_UPLOAD = 12 * 1024 * 1024;
const MAX_PIXELS = 40_000_000;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  if (req.method !== "POST") return json(req, 405, { error: "method" });
  if (Number(req.headers.get("content-length") ?? 0) > MAX_UPLOAD + 10000) return json(req, 413, { error: "too_large" });

  let form: FormData;
  try { form = await req.formData(); } catch { return json(req, 400, { error: "form" }); }
  const db = admin();
  const env = resolveEnv(req, Number(form.get("env")));
  const who = await requireAdmin(req, db, env);
  if (who instanceof Response) return who;

  const file = form.get("file");
  if (!(file instanceof File)) return json(req, 400, { error: "file" });
  if (file.size > MAX_UPLOAD) return json(req, 413, { error: "too_large" });
  let image: Image;
  try {
    const decoded = await Image.decode(new Uint8Array(await file.arrayBuffer()));
    if (!(decoded instanceof Image)) throw new Error("not a still image");
    image = decoded;
  } catch {
    return json(req, 415, { error: "format" });
  }
  if (image.width * image.height > MAX_PIXELS) return json(req, 413, { error: "too_large" });

  if (image.width > WIDTH) image = shrink(image, WIDTH, Math.max(1, Math.round(image.height * WIDTH / image.width)));
  const path = `${env}/${crypto.randomUUID()}.jpg`;
  const { error } = await db.storage.from("images").upload(path, await image.encodeJPEG(QUALITY), {
    contentType: "image/jpeg", cacheControl: "31536000",
  });
  if (error) return json(req, 500, { error: "store" });
  return json(req, 200, { image: db.storage.from("images").getPublicUrl(path).data.publicUrl });
});
