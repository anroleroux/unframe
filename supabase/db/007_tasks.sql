-- ============================================================
--  007 — projects and tasks: the app starter's example models. Leave this
--  file out, or use it as the pattern for models of your own.
--  Private; read and written by the `api` function, for admins.
-- ============================================================

CREATE TABLE IF NOT EXISTS projects (
  id             BIGSERIAL    PRIMARY KEY,
  env            SMALLINT     NOT NULL CHECK (env IN (0, 1)),
  name           TEXT         NOT NULL,
  created_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS tasks (
  id             BIGSERIAL    PRIMARY KEY,
  env            SMALLINT     NOT NULL CHECK (env IN (0, 1)),
  project_id     BIGINT       REFERENCES projects(id) ON DELETE SET NULL,
  title          TEXT         NOT NULL,
  status         TEXT         NOT NULL DEFAULT 'To do' CHECK (status IN ('To do', 'Doing', 'Done')),
  notes          TEXT         NOT NULL DEFAULT '',
  created_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS tasks_project_id_idx ON tasks (project_id);
