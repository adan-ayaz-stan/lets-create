-- lets-create PostgreSQL tables
-- Centralized root migration

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE IF NOT EXISTS lc_projects (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_lc_projects_user_id ON lc_projects(user_id);

CREATE TABLE IF NOT EXISTS lc_files (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id UUID NOT NULL REFERENCES lc_projects(id) ON DELETE CASCADE,
  file_path TEXT NOT NULL,
  content TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(project_id, file_path)
);
CREATE INDEX IF NOT EXISTS idx_lc_files_project_id ON lc_files(project_id);

CREATE TABLE IF NOT EXISTS lc_chat_sessions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id UUID NOT NULL REFERENCES lc_projects(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT 'New Chat',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_lc_chat_sessions_project_id ON lc_chat_sessions(project_id);

CREATE TABLE IF NOT EXISTS lc_messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id UUID NOT NULL REFERENCES lc_projects(id) ON DELETE CASCADE,
  chat_session_id UUID NOT NULL REFERENCES lc_chat_sessions(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content TEXT NOT NULL DEFAULT '',
  tool_calls JSONB,
  tool_results JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_lc_messages_session ON lc_messages(chat_session_id);

CREATE OR REPLACE FUNCTION lc_upsert_file(
  p_project_id UUID,
  p_file_path TEXT,
  p_content TEXT
) RETURNS VOID AS $$
BEGIN
  INSERT INTO lc_files (project_id, file_path, content)
  VALUES (p_project_id, p_file_path, p_content)
  ON CONFLICT (project_id, file_path)
  DO UPDATE SET content = EXCLUDED.content, updated_at = NOW();
END;
$$ LANGUAGE plpgsql;
