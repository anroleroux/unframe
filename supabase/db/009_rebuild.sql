-- ============================================================
--  009 — build the site again when what it publishes changes.
--  For a site whose pages are written from the database (make/pages.js).
--  A change to a table named at the bottom starts the repository's GitHub
--  workflow, whoever made it: the app, or the dashboard.
--
--  Switch on the pg_net extension, make a fine-grained GitHub token for
--  the repository with only "Actions: read and write", and keep the two in
--  the Vault (Supabase → Integrations → Vault, or):
--    SELECT vault.create_secret('https://api.github.com/repos/OWNER/REPO/actions/workflows/pages.yml/dispatches', 'rebuild_url_1');
--    SELECT vault.create_secret('github_pat_…', 'rebuild_token');
--  rebuild_url_0 is the same for staging. Without them nothing is called.
--  It builds the branch main.
-- ============================================================

CREATE OR REPLACE FUNCTION ask_rebuild() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  row_env SMALLINT := CASE WHEN TG_OP = 'DELETE' THEN OLD.env ELSE NEW.env END;
  asked   TEXT := 'app.rebuild_' || row_env;
  url     TEXT;
  token   TEXT;
BEGIN
  -- once for each transaction, however many rows it changes
  IF current_setting(asked, TRUE) = 'yes' THEN RETURN NULL; END IF;
  PERFORM set_config(asked, 'yes', TRUE);
  BEGIN
    SELECT decrypted_secret INTO url FROM vault.decrypted_secrets WHERE name = 'rebuild_url_' || row_env;
    SELECT decrypted_secret INTO token FROM vault.decrypted_secrets WHERE name = 'rebuild_token';
    IF url IS NULL OR token IS NULL THEN RETURN NULL; END IF;
    PERFORM net.http_post(url := url, body := '{"ref": "main"}'::JSONB, headers := jsonb_build_object(
      'Authorization', 'Bearer ' || token, 'Accept', 'application/vnd.github+json',
      'Content-Type', 'application/json', 'User-Agent', 'site-rebuild'));
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'the site was not asked to rebuild: %', SQLERRM;      -- the change itself still stands
  END;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION ask_rebuild() FROM PUBLIC, anon, authenticated;

-- Name here every table whose rows are written into pages.
DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['makers', 'works'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS ask_rebuild ON %I', t);
    EXECUTE format('CREATE TRIGGER ask_rebuild AFTER INSERT OR UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION ask_rebuild()', t);
  END LOOP;
END $$;
