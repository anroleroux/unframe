-- ============================================================
--  002 — the catalogue: categories, products, shipping methods.
--  PUBLIC ON PURPOSE: these are what the site publishes, so anyone may
--  read them straight from PostgREST. Never add a private column here.
--  Written only by the `api` function.
-- ============================================================

CREATE TABLE IF NOT EXISTS categories (
  id             BIGSERIAL     PRIMARY KEY,
  env            SMALLINT      NOT NULL CHECK (env IN (0, 1)),
  name           TEXT          NOT NULL,
  slug           TEXT          NOT NULL,
  position       INTEGER       NOT NULL DEFAULT 0,
  UNIQUE (env, slug)
);

CREATE TABLE IF NOT EXISTS products (
  id             BIGSERIAL     PRIMARY KEY,
  env            SMALLINT      NOT NULL CHECK (env IN (0, 1)),
  category_id    BIGINT        REFERENCES categories(id) ON DELETE SET NULL,
  name           TEXT          NOT NULL,
  slug           TEXT          NOT NULL,
  description    TEXT          NOT NULL DEFAULT '',
  price          NUMERIC(10,2) NOT NULL CHECK (price >= 0),
  stock          INTEGER       NOT NULL DEFAULT 0,
  image          TEXT          NOT NULL DEFAULT '',     -- a URL, or '' for none
  position       INTEGER       NOT NULL DEFAULT 0,
  UNIQUE (env, slug)
);
CREATE INDEX IF NOT EXISTS products_category_id_idx ON products (category_id);

CREATE TABLE IF NOT EXISTS shipping_methods (
  id             BIGSERIAL     PRIMARY KEY,
  env            SMALLINT      NOT NULL CHECK (env IN (0, 1)),
  name           TEXT          NOT NULL,
  eta            TEXT          NOT NULL DEFAULT '',
  price          NUMERIC(10,2) NOT NULL CHECK (price >= 0),
  free_over      NUMERIC(10,2),                         -- free from this subtotal; NULL = never
  position       INTEGER       NOT NULL DEFAULT 0
);

DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['categories', 'products', 'shipping_methods'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS "public read" ON %I', t);
    EXECUTE format('CREATE POLICY "public read" ON %I FOR SELECT TO anon, authenticated USING (true)', t);
    EXECUTE format('GRANT SELECT ON %I TO anon, authenticated', t);
  END LOOP;
END $$;
