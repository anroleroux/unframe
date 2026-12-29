-- ============================================================
--  006 — who may change things, and where pictures are kept.
--  A signed-in person is an admin of an env when their email is listed.
--  Add yourself:  INSERT INTO admins (env, email) VALUES (0, 'you@…'), (1, 'you@…');
--  The bucket is public to read; only the `image` function writes to it
--  (storage.objects gets no policies).
-- ============================================================

CREATE TABLE IF NOT EXISTS admins (
  id             BIGSERIAL    PRIMARY KEY,
  env            SMALLINT     NOT NULL CHECK (env IN (0, 1)),
  email          TEXT         NOT NULL CHECK (email = LOWER(email)),
  created_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  UNIQUE (env, email)
);
ALTER TABLE admins ENABLE ROW LEVEL SECURITY;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('images', 'images', TRUE, 2097152, ARRAY['image/jpeg'])
ON CONFLICT (id) DO NOTHING;
