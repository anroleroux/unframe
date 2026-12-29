-- ============================================================
--  005 — article reactions, and visits per week for the sparkline.
--  Private; read and written by the `react` and `visits` functions.
-- ============================================================

CREATE TABLE IF NOT EXISTS reactions (
  id             BIGSERIAL    PRIMARY KEY,
  env            SMALLINT     NOT NULL CHECK (env IN (0, 1)),
  session_id     BIGINT       NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  page           TEXT         NOT NULL,
  reaction       SMALLINT     NOT NULL CHECK (reaction BETWEEN 1 AND 3),   -- what each means is in the page
  created_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
ALTER TABLE reactions ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS reactions_page_idx ON reactions (env, page, reaction);
CREATE INDEX IF NOT EXISTS reactions_session_id_idx ON reactions (session_id);

CREATE OR REPLACE FUNCTION reaction_counts(p_page TEXT, p_env SMALLINT)
RETURNS TABLE (reaction SMALLINT, count BIGINT)
LANGUAGE sql STABLE
SET search_path = public
AS $$
  SELECT r.reaction, COUNT(*) FROM reactions r WHERE r.page = p_page AND r.env = p_env GROUP BY r.reaction;
$$;

CREATE INDEX IF NOT EXISTS page_views_page_idx ON page_views (env, page, created_at);

-- Monday-start weeks from the first view until now, empty ones as 0.
CREATE OR REPLACE FUNCTION visits_weekly(p_page TEXT, p_env SMALLINT)
RETURNS TABLE (week DATE, views BIGINT)
LANGUAGE sql STABLE
SET search_path = public
AS $$
  WITH counts AS (
    SELECT date_trunc('week', created_at) AS week, COUNT(*) AS views
    FROM page_views WHERE page = p_page AND env = p_env GROUP BY 1
  )
  SELECT s.week::DATE, COALESCE(c.views, 0)
  FROM generate_series((SELECT MIN(week) FROM counts), date_trunc('week', NOW()), INTERVAL '1 week') AS s(week)
  LEFT JOIN counts c USING (week)
  ORDER BY 1;
$$;
REVOKE ALL ON FUNCTION reaction_counts(TEXT, SMALLINT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION visits_weekly(TEXT, SMALLINT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION reaction_counts(TEXT, SMALLINT) TO service_role;
GRANT EXECUTE ON FUNCTION visits_weekly(TEXT, SMALLINT) TO service_role;
