-- 0004_archive_consistency.sql
-- Ensure archived and archived_at columns remain consistent.
-- archived MUST equal (archived_at IS NOT NULL).

CREATE OR REPLACE FUNCTION sync_archived_flag()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.archived = (NEW.archived_at IS NOT NULL);
  RETURN NEW;
END;
$$;

CREATE TRIGGER projects_sync_archived_flag
  BEFORE INSERT OR UPDATE ON projects
  FOR EACH ROW
  EXECUTE FUNCTION sync_archived_flag();

-- Backfill existing rows to ensure consistency.
UPDATE projects
SET archived = (archived_at IS NOT NULL)
WHERE archived IS DISTINCT FROM (archived_at IS NOT NULL);
