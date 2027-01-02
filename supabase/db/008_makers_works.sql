-- ============================================================
--  008 — makers and their works, each with a page of its own
--  (comps/catalogue.js, make/pages.js), and the addresses they had.
--  PUBLIC ON PURPOSE, but only what is published: a draft can't be read
--  with the publishable key. Never add a private column here.
--  Written only by the `api` function.
--
--  The database keeps the addresses, whoever changes a row:
--    a new row without a slug gets one from its name, made unique with -2;
--    a new name leaves the slug alone;
--    a changed slug, or a work moved to another maker, leaves its old
--    address in old_addresses, and the build makes that lead on.
-- ============================================================

-- The same as js/store.js: "Afternoon, Held" → afternoon-held
CREATE OR REPLACE FUNCTION slugify(t TEXT) RETURNS TEXT
LANGUAGE sql IMMUTABLE SET search_path = pg_catalog AS $$
  SELECT COALESCE(NULLIF(trim(BOTH '-' FROM regexp_replace(lower(regexp_replace(
    normalize(t, NFD), '[\u0300-\u036f]', '', 'g')), '[^a-z0-9]+', '-', 'g')), ''), 'untitled')
$$;

CREATE TABLE IF NOT EXISTS makers (
  id             BIGSERIAL     PRIMARY KEY,
  env            SMALLINT      NOT NULL CHECK (env IN (0, 1)),
  name           TEXT          NOT NULL CHECK (name <> ''),
  slug           TEXT          NOT NULL CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  bio            TEXT          NOT NULL DEFAULT '',
  image          TEXT          NOT NULL DEFAULT '',     -- a URL, or '' for none
  image_alt      TEXT          NOT NULL DEFAULT '',     -- what it shows, in words
  position       INTEGER       NOT NULL DEFAULT 0,
  published      BOOLEAN       NOT NULL DEFAULT FALSE,
  updated_at     TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  UNIQUE (env, slug)
);

CREATE TABLE IF NOT EXISTS works (
  id             BIGSERIAL     PRIMARY KEY,
  env            SMALLINT      NOT NULL CHECK (env IN (0, 1)),
  maker_id       BIGINT        NOT NULL REFERENCES makers(id),   -- a maker with works can't be deleted
  name           TEXT          NOT NULL CHECK (name <> ''),
  slug           TEXT          NOT NULL CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  kind           TEXT          NOT NULL DEFAULT '',     -- "stoneware bowl", for titles
  medium         TEXT          NOT NULL DEFAULT '',
  size           TEXT          NOT NULL DEFAULT '',
  year           TEXT          NOT NULL DEFAULT '',
  price          NUMERIC(12,2) CHECK (price >= 0),      -- NULL or 0: on request
  status         TEXT          NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'sold')),
  description    TEXT          NOT NULL DEFAULT '',
  image          TEXT          NOT NULL DEFAULT '',
  image_alt      TEXT          NOT NULL DEFAULT '',
  position       INTEGER       NOT NULL DEFAULT 0,
  published      BOOLEAN       NOT NULL DEFAULT FALSE,
  updated_at     TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  UNIQUE (maker_id, slug)
);

-- work_id NULL: an old slug of the maker. Otherwise an old slug of the work,
-- under the maker it had then.
CREATE TABLE IF NOT EXISTS old_addresses (
  id             BIGSERIAL     PRIMARY KEY,
  env            SMALLINT      NOT NULL CHECK (env IN (0, 1)),
  maker_id       BIGINT        NOT NULL REFERENCES makers(id) ON DELETE CASCADE,
  work_id        BIGINT        REFERENCES works(id) ON DELETE CASCADE,
  slug           TEXT          NOT NULL,
  created_at     TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS old_addresses_maker_id_idx ON old_addresses (maker_id);
CREATE INDEX IF NOT EXISTS old_addresses_work_id_idx ON old_addresses (work_id);

-- Is the slug free, for a maker, or for a work of this maker? One that
-- still leads on to something else is not.
CREATE OR REPLACE FUNCTION slug_taken(p_env SMALLINT, p_maker BIGINT, p_slug TEXT, p_id BIGINT) RETURNS BOOLEAN
LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT CASE WHEN p_maker IS NULL THEN
    EXISTS (SELECT 1 FROM makers WHERE env = p_env AND slug = p_slug AND id <> p_id) OR
    EXISTS (SELECT 1 FROM old_addresses WHERE env = p_env AND work_id IS NULL AND slug = p_slug AND maker_id <> p_id)
  ELSE
    EXISTS (SELECT 1 FROM works WHERE maker_id = p_maker AND slug = p_slug AND id <> p_id) OR
    EXISTS (SELECT 1 FROM old_addresses WHERE maker_id = p_maker AND slug = p_slug AND work_id <> p_id)
  END
$$;

CREATE OR REPLACE FUNCTION keep_address() RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  is_work   BOOLEAN := TG_TABLE_NAME = 'works';
  maker     BIGINT  := to_jsonb(NEW) ->> 'maker_id';    -- NULL for a maker
  was_maker BIGINT;
  base      TEXT;
  n         INTEGER := 2;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW IS NOT DISTINCT FROM OLD THEN RETURN NEW; END IF;
    NEW.updated_at := NOW();
    was_maker := to_jsonb(OLD) ->> 'maker_id';
    NEW.slug := CASE WHEN COALESCE(NEW.slug, '') = '' THEN OLD.slug ELSE slugify(NEW.slug) END;
    IF NEW.slug = OLD.slug AND maker IS NOT DISTINCT FROM was_maker THEN RETURN NEW; END IF;
  ELSE
    NEW.slug := slugify(COALESCE(NULLIF(NEW.slug, ''), NEW.name));
  END IF;

  base := NEW.slug;
  WHILE slug_taken(NEW.env, maker, NEW.slug, NEW.id) LOOP
    NEW.slug := base || '-' || n;
    n := n + 1;
  END LOOP;

  IF TG_OP = 'UPDATE' THEN
    DELETE FROM old_addresses                            -- back at an address it had before
      WHERE slug = NEW.slug AND CASE WHEN is_work THEN work_id = NEW.id AND maker_id = maker
                                     ELSE work_id IS NULL AND maker_id = NEW.id END;
    INSERT INTO old_addresses (env, maker_id, work_id, slug)
      VALUES (OLD.env, COALESCE(was_maker, OLD.id), CASE WHEN is_work THEN OLD.id END, OLD.slug);
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS keep_address ON makers;
CREATE TRIGGER keep_address BEFORE INSERT OR UPDATE ON makers FOR EACH ROW EXECUTE FUNCTION keep_address();
DROP TRIGGER IF EXISTS keep_address ON works;
CREATE TRIGGER keep_address BEFORE INSERT OR UPDATE ON works FOR EACH ROW EXECUTE FUNCTION keep_address();

-- Anyone may read what is published. The inner SELECTs are themselves held
-- to these rules, so a draft's works and old addresses stay hidden too.
ALTER TABLE makers ENABLE ROW LEVEL SECURITY;
ALTER TABLE works ENABLE ROW LEVEL SECURITY;
ALTER TABLE old_addresses ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "public read" ON makers;
CREATE POLICY "public read" ON makers FOR SELECT TO anon, authenticated USING (published);
DROP POLICY IF EXISTS "public read" ON works;
CREATE POLICY "public read" ON works FOR SELECT TO anon, authenticated
  USING (published AND EXISTS (SELECT 1 FROM makers m WHERE m.id = maker_id));
DROP POLICY IF EXISTS "public read" ON old_addresses;
CREATE POLICY "public read" ON old_addresses FOR SELECT TO anon, authenticated
  USING (CASE WHEN work_id IS NULL THEN EXISTS (SELECT 1 FROM makers m WHERE m.id = maker_id)
              ELSE EXISTS (SELECT 1 FROM works w WHERE w.id = work_id) END);
GRANT SELECT ON makers, works, old_addresses TO anon, authenticated;
