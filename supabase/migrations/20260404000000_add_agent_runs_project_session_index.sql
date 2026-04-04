-- Speeds up getLatestAgentRunForSession(project_id, chat_session_id)
CREATE INDEX IF NOT EXISTS idx_lc_agent_runs_project_session_created
ON lc_agent_runs(project_id, chat_session_id, created_at DESC);
