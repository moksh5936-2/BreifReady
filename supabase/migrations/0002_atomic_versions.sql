-- BriefReady schema migration: atomic version management
-- Migration: 0002_atomic_versions.sql
--
-- Adds a transactional RPC function for saving project snapshots and
-- version numbers atomically with optimistic concurrency control.
--
-- The function:
-- 1. Verifies the caller owns the project (RLS already enforces this).
-- 2. Checks the project's current revision matches the expected revision.
-- 3. Inserts a new project_version snapshot.
-- 4. Increments the project revision atomically.
-- 5. Returns the new version number.
--
-- If the expected revision does not match (stale client), the function
-- raises an exception so the caller can preserve unsaved work and offer
-- reload or comparison.

CREATE OR REPLACE FUNCTION save_project_version(
  p_project_id UUID,
  p_user_id UUID,
  p_snapshot JSONB,
  p_change_summary TEXT,
  p_rule_version TEXT,
  p_expected_revision INTEGER
)
RETURNS INTEGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_version_number INTEGER;
  v_current_revision INTEGER;
BEGIN
  -- Ownership is also enforced by RLS, but we assert it explicitly here.
  IF NOT EXISTS (
    SELECT 1 FROM projects
    WHERE id = p_project_id AND user_id = p_user_id
  ) THEN
    RAISE EXCEPTION 'Project not found or not accessible';
  END IF;

  -- Optimistic concurrency: reject stale revisions.
  SELECT revision INTO v_current_revision
  FROM projects
  WHERE id = p_project_id;

  IF v_current_revision IS NULL THEN
    RAISE EXCEPTION 'Project not found';
  END IF;

  IF v_current_revision <> p_expected_revision THEN
    RAISE EXCEPTION 'Revision conflict: current % expected %', v_current_revision, p_expected_revision
      USING ERRCODE = '40001';
  END IF;

  -- Determine next version number within the same transaction.
  SELECT COALESCE(MAX(version_number), 0) + 1
  INTO v_version_number
  FROM project_versions
  WHERE project_id = p_project_id;

  INSERT INTO project_versions (
    project_id, version_number, snapshot, schema_version, rule_version, change_summary
  )
  VALUES (
    p_project_id, v_version_number, p_snapshot, '1', p_rule_version, p_change_summary
  );

  UPDATE projects
  SET revision = v_version_number, updated_at = now()
  WHERE id = p_project_id;

  RETURN v_version_number;
END;
$$;

-- Allow authenticated users to execute the function.
-- Security invoker: RLS on underlying tables still applies.
ALTER FUNCTION save_project_version(
  UUID, UUID, JSONB, TEXT, TEXT, INTEGER
) SECURITY INVOKER;

GRANT EXECUTE ON FUNCTION save_project_version(
  UUID, UUID, JSONB, TEXT, TEXT, INTEGER
) TO authenticated;
