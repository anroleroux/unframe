-- ============================================================
--  003 — enquiries and newsletter sign-ups.
--  Private; written by the `enquiry` and `subscribe` functions.
-- ============================================================

CREATE TABLE IF NOT EXISTS enquiries (
  id             BIGSERIAL    PRIMARY KEY,
  env            SMALLINT     NOT NULL CHECK (env IN (0, 1)),
  session_id     BIGINT       NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  subject        TEXT         NOT NULL DEFAULT '',
  name           TEXT         NOT NULL,
  email          TEXT         NOT NULL,
  message        TEXT         NOT NULL,
  created_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
ALTER TABLE enquiries ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS enquiries_created_at_idx ON enquiries (created_at DESC);
CREATE INDEX IF NOT EXISTS enquiries_session_id_idx ON enquiries (session_id);

CREATE TABLE IF NOT EXISTS subscribers (
  id             BIGSERIAL    PRIMARY KEY,
  env            SMALLINT     NOT NULL CHECK (env IN (0, 1)),
  session_id     BIGINT       NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  email          TEXT         NOT NULL,             -- lower case
  created_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  UNIQUE (env, email)
);
ALTER TABLE subscribers ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS subscribers_session_id_idx ON subscribers (session_id);
