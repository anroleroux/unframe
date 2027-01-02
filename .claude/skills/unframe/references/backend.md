# The back end

Add one when the app needs shared or lasting data, not at the start. Supabase
first. A Go service with Postgres (run locally with Docker Compose) is the step
after, or when one is asked for: only the online half of `ui/js/api.js` changes.

## Rules

- **Every table is private**: row-level security on and no policies, so the
  publishable key reads and writes nothing. Edge functions, using the service
  role, are the only way in.
- **A public table is an exception with a reason**: content the site publishes,
  like a catalogue. It gets one `SELECT` policy and must never hold a private
  column. Say so in the README.
- **All writes go through an edge function**, which validates, limits the rate
  and then stores. The browser is never trusted for a price, an env, a role or an
  owner.
- `env` is on every row: 0 staging, 1 production. The function takes it from the
  request's origin; the build's `DB_ENV` only counts where the origin can't tell.
- The publishable key and URL are public. Everything else (service role, payment
  keys, mail passwords) lives in function secrets, never in the repository.

## Schema

- Names are `snake_case`, tables plural, indexes `<table>_<column>_idx`.
- `id BIGSERIAL PRIMARY KEY` everywhere. A natural key is a `UNIQUE` column.
- `env SMALLINT NOT NULL CHECK (env IN (0, 1))`, and
  `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`.
- Anything a visitor does carries `session_id BIGINT NOT NULL REFERENCES
  sessions(id) ON DELETE CASCADE`. The browser only knows its random
  `sessions.token`; `resolveSession` turns it into the id and makes the row if
  there is none.
- The IP address is never stored, only its salted hash.
- `001_shared.sql` (`sessions`, `page_views`, `rate_limits`) is the same in every
  app. Copy it unchanged.
- Files are numbered and safe to run twice. Once one has run anywhere, change it
  with a new file.
- **Two apps in one Supabase project**: prefix the tables of the second.

## Functions

Each starts the same way; see `subscribe` for the shortest whole one.

```ts
const body = await start(req);                       // preflight, method, JSON
if (body instanceof Response) return body;
if (text(body.website, 200)) return json(req, 200, { ok: true });   // honeypot
// validate …
const slow = await limit(req, db, "name", body.token, 5, 600);      // by IP and browser
if (slow) return slow;
```

- Errors are a status and a short code, `{ error: "unavailable" }`; the browser
  turns them into words. `api` may add a `message` meant for people.
- New function: add it to `config.toml` with `verify_jwt = false`. It must then
  check its caller itself: `requireAdmin`, or a signature.

## Setting up a project

1. Run `db/*.sql` in order in the SQL editor. Add yourself to `admins`.
2. Put the site's addresses in `ORIGINS` in `_shared/common.ts`.
3. Secrets: `supabase secrets set IP_HASH_SALT=$(openssl rand -hex 32)`, plus
   those named at the top of `email.ts`, `paystack.ts` or `payfast.ts`. A site
   built from its data also needs those at the top of `009_rebuild.sql`.
4. `supabase functions deploy --project-ref REF`
5. Authentication → URL Configuration: the Site URL, and every address under
   Redirect URLs, or emailed links go astray.
6. Set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` as variables of the
   repository.

## Payments

`order` prices the cart from the catalogue, stores it `pending` under a fresh
reference, and sends the buyer to Paystack or PayFast. `mark_order_paid()`
settles it once, under a lock, whoever calls first.

- Only the server's own check marks an order paid: a signed notice, or asking the
  gateway. The buyer coming back proves nothing.
- Staging always uses the test keys (Paystack) or the sandbox (PayFast).
- Webhooks: Paystack's dashboard takes the `paystack-webhook` URL, on both its
  Test and Live side. PayFast is told where to call with each payment.
- `oversold` and `mismatch` need a person; the owner is emailed.
- The online checkout needs path addresses, so not `ROUTER_HASH`.
- Selling for others: `paystack_split.ts`.

## Sign-in

`ui/js/auth.js` talks to Supabase Auth without its SDK. `signin.password = false`
emails a link; `true` takes a password too. Being signed in gives nobody rights:
the `admins` table does, per env. For people who own their own rows, put
`user_id UUID` on the table and check it in the function.
