-- BriefReady schema migration: archived boolean column
-- Migration: 0003_archived_boolean.sql
--
-- Adds an explicit `archived` boolean column to projects, reconciling the
-- existing `archived_at` timestamp. Existing rows are backfilled so that
-- archived = (archived_at IS NOT NULL).
--
-- Additive change only: no data is destroyed.

ALTER TABLE projects
ADD COLUMN IF NOT EXISTS archived BOOLEAN NOT NULL DEFAULT false;

UPDATE projects
SET archived = (archived_at IS NOT NULL)
WHERE archived_at IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_projects_user_archived ON projects(user_id, archived);
