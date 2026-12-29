// enquiry — a message from a contact form: stored, then emailed to the
// owner, whose reply goes to the sender.

import { admin, EMAIL, json, limit, resolveEnv, resolveSession, start, text, validToken } from "../_shared/common.ts";
import { tellOwner } from "../_shared/email.ts";

Deno.serve(async (req) => {
  const body = await start(req);
  if (body instanceof Response) return body;
  if (text(body.website, 200)) return json(req, 200, { ok: true });      // honeypot: say it worked

  const f = { subject: text(body.subject, 200), name: text(body.name, 200), email: text(body.email, 320), message: text(body.message, 5000) };
  if (!validToken(body.token)) return json(req, 400, { error: "token" });
  if (!f.name || !f.message || !EMAIL.test(f.email)) return json(req, 400, { error: "fields" });

  const db = admin();
  const slow = await limit(req, db, "enquiry", body.token, 5, 600);
  if (slow) return slow;

  const env = resolveEnv(req, body.env);
  const { error } = await db.from("enquiries").insert({ env, session_id: await resolveSession(db, req, body.token, env), ...f });
  if (error) return json(req, 500, { error: "store" });

  // a failed email loses nothing: the enquiry is stored
  await tellOwner(env, {
    subject: "Enquiry" + (f.subject ? ": " + f.subject : " from " + f.name), replyTo: f.email,
    text: `${f.name} <${f.email}> wrote:\n\n${f.message}\n\nReply to this email to answer them.`,
  });
  return json(req, 200, { ok: true });
});
