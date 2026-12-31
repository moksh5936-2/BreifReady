-- BriefReady initial schema
-- Migration: 0001_initial.sql
--
-- Required environment variables:
--   NEXT_PUBLIC_SUPABASE_URL
--   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
--
-- Required Supabase dashboard authentication settings:
--   Authentication > Settings > Enable email authenticator
--   Authentication > URL Configuration > Site URL and redirect URLs
--     (local: http://localhost:3000/auth/callback, http://localhost:3000/auth/reset-password)
--     (prod:  https://<site>.netlify.app/auth/callback, https://<site>.netlify.app/auth/reset-password)
--
-- Manual setup:
--   1. Apply this migration in the Supabase SQL Editor.
--   2. Configure email templates under Authentication > Templates if desired.
--   3. Add the redirect URLs above and set the Site URL.

-- Enable UUID generation.
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ------------------------------------------------------------------
-- Table: profiles
-- ------------------------------------------------------------------
CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ------------------------------------------------------------------
-- Table: projects
-- ------------------------------------------------------------------
CREATE TABLE projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT,
  original_request TEXT NOT NULL,
  project_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  schema_version TEXT NOT NULL DEFAULT '1',
  revision INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  archived_at TIMESTAMPTZ
);

-- ------------------------------------------------------------------
-- Table: project_versions
-- ------------------------------------------------------------------
CREATE TABLE project_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  version_number INTEGER NOT NULL,
  snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  schema_version TEXT NOT NULL DEFAULT '1',
  rule_version TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  change_summary TEXT,
  CONSTRAINT project_versions_project_id_version_number_key
    UNIQUE (project_id, version_number)
);

-- ------------------------------------------------------------------
-- Indexes
-- ------------------------------------------------------------------
CREATE INDEX idx_projects_user_id ON projects(user_id);
CREATE INDEX idx_projects_archived_at ON projects(archived_at);
CREATE INDEX idx_project_versions_project_id ON project_versions(project_id);

-- ------------------------------------------------------------------
-- Row Level Security
-- ------------------------------------------------------------------
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE project_versions ENABLE ROW LEVEL SECURITY;

-- Profiles: users manage their own profile only.
CREATE POLICY profiles_select_own ON profiles
  FOR SELECT USING (auth.uid() = id);
CREATE POLICY profiles_insert_own ON profiles
  FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY profiles_update_own ON profiles
  FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- Projects: users manage only their own projects; ownership cannot be transferred.
CREATE POLICY projects_select_own ON projects
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY projects_insert_own ON projects
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY projects_update_own ON projects
  FOR UPDATE USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
CREATE POLICY projects_delete_own ON projects
  FOR DELETE USING (auth.uid() = user_id);

-- Project versions: access only when owning the project;
-- snapshots are immutable after creation (no update/delete).
CREATE POLICY project_versions_select_own ON project_versions
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM projects WHERE projects.id = project_versions.project_id AND projects.user_id = auth.uid())
  );
CREATE POLICY project_versions_insert_own ON project_versions
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM projects WHERE projects.id = project_versions.project_id AND projects.user_id = auth.uid())
  );

-- Restrict anonymous access: no policy grants anything to unauthenticated roles,
-- so anonymous reads/writes are denied by default.

-- ------------------------------------------------------------------
-- Timestamps: keep updated_at fresh on projects updates.
-- ------------------------------------------------------------------
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER projects_set_updated_at
  BEFORE UPDATE ON projects
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER profiles_set_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();
