// ============================================================
//  Email, from a Google Workspace mailbox. Two ways to sign in; the first
//  whose secrets are set is used:
//    SMTP       SMTP_USER, SMTP_PASS (an app password: Google account →
//               Security → 2-Step Verification → App passwords)
//    Gmail API  GMAIL_SENDER, GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET,
//               GMAIL_REFRESH_TOKEN (an OAuth client you consented to once,
//               scope gmail.send), for a domain that forbids app passwords
//  Also: MAIL_FROM ("Name <address>", optional) and OWNER_EMAIL (who hears
//  about enquiries and orders).
//  With none set nothing is sent and the answer is false: callers keep
//  their own record either way. Never throws.
// ============================================================

import nodemailer from "npm:nodemailer@6";

export type Mail = { to: string; subject: string; text: string; html?: string; replyTo?: string };

const secret = (name: string) => (Deno.env.get(name) ?? "").trim();

export async function sendEmail(env: number, mail: Mail): Promise<boolean> {
  const sender = secret("SMTP_USER") || secret("GMAIL_SENDER");
  if (!sender || !mail.to) return false;
  const message = { ...mail, from: secret("MAIL_FROM") || sender, subject: (env === 1 ? "" : "[staging] ") + mail.subject };
  try {
    if (secret("SMTP_PASS")) {
      await nodemailer.createTransport({
        host: "smtp.gmail.com", port: 465, secure: true,      // functions can't use 25 or 587
        auth: { user: sender, pass: secret("SMTP_PASS") },
        connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 10000,
      }).sendMail(message);
      return true;
    }
    if (secret("GMAIL_REFRESH_TOKEN")) {
      await sendByGmail(message);
      return true;
    }
  } catch (e) {
    console.error("email failed:", e instanceof Error ? e.message : e);
  }
  return false;
}

export function tellOwner(env: number, mail: Omit<Mail, "to">): Promise<boolean> {
  return sendEmail(env, { ...mail, to: secret("OWNER_EMAIL") });
}

async function sendByGmail(message: Mail & { from: string }): Promise<void> {
  const auth = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "refresh_token", client_id: secret("GMAIL_CLIENT_ID"),
      client_secret: secret("GMAIL_CLIENT_SECRET"), refresh_token: secret("GMAIL_REFRESH_TOKEN"),
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!auth.ok) throw new Error(`token ${auth.status}`);
  const { access_token } = await auth.json();
  // nodemailer writes the message; the API sends it
  const built = await nodemailer.createTransport({ streamTransport: true, buffer: true }).sendMail(message);
  const raw = built.message.toString("base64url");
  const res = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
    method: "POST",
    headers: { "Authorization": `Bearer ${access_token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ raw }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`send ${res.status}`);
}
