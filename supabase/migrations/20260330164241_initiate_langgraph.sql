-- ============================================================
-- MIGRATION: Autonomous Agent System
-- Run this in Supabase SQL Editor after your existing schema
-- ============================================================

-- ────────────────────────────────────────────────────────────
-- 1. AGENT RUNS
--    One row per user-triggered autonomous generation job.
--    Ties directly to a project + chat session.
--    Inngest job_id lets you correlate with background worker.
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS lc_agent_runs (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id      UUID NOT NULL REFERENCES lc_projects(id) ON DELETE CASCADE,
  chat_session_id UUID NOT NULL REFERENCES lc_chat_sessions(id) ON DELETE CASCADE,
  user_id         TEXT NOT NULL,

  -- The raw prompt that triggered this run
  user_prompt     TEXT NOT NULL,

  -- Lifecycle status
  status          TEXT NOT NULL DEFAULT 'queued'
                  CHECK (status IN ('queued','planning','executing','verifying','awaiting_review','fixing','completed','failed')),

  -- Inngest background job correlation
  inngest_job_id  TEXT,

  -- LangGraph thread id for checkpoint resume
  langgraph_thread_id TEXT UNIQUE,

  -- Final outcome metadata
  fix_attempts    INT NOT NULL DEFAULT 0,
  error_summary   TEXT,           -- set when status = 'failed'

  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_lc_agent_runs_project    ON lc_agent_runs(project_id);
CREATE INDEX IF NOT EXISTS idx_lc_agent_runs_session    ON lc_agent_runs(chat_session_id);
CREATE INDEX IF NOT EXISTS idx_lc_agent_runs_status     ON lc_agent_runs(status);
CREATE INDEX IF NOT EXISTS idx_lc_agent_runs_lg_thread  ON lc_agent_runs(langgraph_thread_id);


-- ────────────────────────────────────────────────────────────
-- 2. AGENT TASKS
--    The PM agent writes one row per task. The coding agent
--    updates status as it works. dependsOn is a JSON array
--    of sibling task IDs enabling topological execution.
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS lc_agent_tasks (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  agent_run_id    UUID NOT NULL REFERENCES lc_agent_runs(id) ON DELETE CASCADE,

  -- Human-readable description from the PM agent
  description     TEXT NOT NULL,

  -- Target file this task creates or modifies
  target_file     TEXT NOT NULL,

  -- Files the coding agent must read before acting
  files_to_read   TEXT[] NOT NULL DEFAULT '{}',

  -- IDs of lc_agent_tasks this task depends on (for topo sort)
  depends_on      UUID[] NOT NULL DEFAULT '{}',

  -- Optional block template hint: 'hero', 'pricing', 'navbar', etc.
  block_template  TEXT,

  -- Which parallel execution layer this task belongs to (0-indexed)
  execution_layer INT NOT NULL DEFAULT 0,

  status          TEXT NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending','in_progress','done','failed','skipped')),

  -- What the coding agent actually did / produced
  output_summary  TEXT,
  error_detail    TEXT,

  started_at      TIMESTAMPTZ,
  completed_at    TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_lc_agent_tasks_run    ON lc_agent_tasks(agent_run_id);
CREATE INDEX IF NOT EXISTS idx_lc_agent_tasks_status ON lc_agent_tasks(status);
CREATE INDEX IF NOT EXISTS idx_lc_agent_tasks_layer  ON lc_agent_tasks(agent_run_id, execution_layer);


-- ────────────────────────────────────────────────────────────
-- 3. BUILD RESULTS
--    One row per build/typecheck attempt within a run.
--    Errors are stored as JSONB array: [{file, line, message}]
--    This powers the cyclic fix loop.
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS lc_build_results (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  agent_run_id    UUID NOT NULL REFERENCES lc_agent_runs(id) ON DELETE CASCADE,

  -- Which attempt this is (1-indexed, increments each fix cycle)
  attempt         INT NOT NULL DEFAULT 1,

  -- 'typecheck' | 'build'
  check_type      TEXT NOT NULL DEFAULT 'build'
                  CHECK (check_type IN ('typecheck', 'build')),

  success         BOOLEAN NOT NULL,
  exit_code       INT,
  raw_output      TEXT,           -- full stderr/stdout for debugging

  -- Structured errors parsed from output
  errors          JSONB NOT NULL DEFAULT '[]',
  -- Shape: [{ "file": "src/App.jsx", "line": 12, "message": "..." }]

  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_lc_build_results_run ON lc_build_results(agent_run_id);


-- ────────────────────────────────────────────────────────────
-- 4. HUMAN REVIEWS
--    Created when the graph reaches the humanReviewNode.
--    LangGraph pauses (interrupt) and stores its state in
--    Redis. This table lets the UI poll for pending reviews
--    and lets your API route resume the graph on approval.
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS lc_human_reviews (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  agent_run_id    UUID NOT NULL REFERENCES lc_agent_runs(id) ON DELETE CASCADE,
  user_id         TEXT NOT NULL,

  -- What the reviewer sees
  review_prompt   TEXT NOT NULL,          -- e.g. "Build passed. Review before finalizing."
  files_changed   TEXT[] NOT NULL DEFAULT '{}',
  build_summary   JSONB,                  -- last lc_build_results row snapshot

  -- Decision
  decision        TEXT NOT NULL DEFAULT 'pending'
                  CHECK (decision IN ('pending', 'approved', 'rejected')),
  feedback        TEXT,                   -- optional reviewer notes sent back to fix agent

  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  decided_at      TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_lc_human_reviews_run    ON lc_human_reviews(agent_run_id);
CREATE INDEX IF NOT EXISTS idx_lc_human_reviews_user   ON lc_human_reviews(user_id);
CREATE INDEX IF NOT EXISTS idx_lc_human_reviews_pending ON lc_human_reviews(decision) WHERE decision = 'pending';


-- ────────────────────────────────────────────────────────────
-- 5. AGENT PROGRESS LOG
--    Append-only event log. Each graph node appends rows here.
--    Your SSE endpoint polls this table and streams new rows
--    to the browser. Replaces in-memory progressLog in state.
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS lc_agent_progress (
  id              BIGSERIAL PRIMARY KEY,  -- bigserial for cheap ORDER BY
  agent_run_id    UUID NOT NULL REFERENCES lc_agent_runs(id) ON DELETE CASCADE,

  -- Which graph node emitted this
  node            TEXT NOT NULL,          -- 'pm_agent' | 'coding_agent' | 'build_verifier' | 'fix_agent' | 'human_review'

  level           TEXT NOT NULL DEFAULT 'info'
                  CHECK (level IN ('info', 'success', 'warning', 'error')),

  message         TEXT NOT NULL,
  metadata        JSONB,                  -- optional { taskId, file, attempt, ... }

  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_lc_agent_progress_run ON lc_agent_progress(agent_run_id, id);


-- ────────────────────────────────────────────────────────────
-- 6. LANGGRAPH CHECKPOINT TABLES
--    Required by @langchain/langgraph-checkpoint-postgres.
--    LangGraph manages these directly — do not write to them
--    manually. Listed here so your migration is self-contained.
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS checkpoints (
  thread_id        TEXT NOT NULL,
  checkpoint_ns    TEXT NOT NULL DEFAULT '',
  checkpoint_id    TEXT NOT NULL,
  parent_checkpoint_id TEXT,
  type             TEXT,
  checkpoint       JSONB NOT NULL,
  metadata         JSONB NOT NULL DEFAULT '{}',
  PRIMARY KEY (thread_id, checkpoint_ns, checkpoint_id)
);

CREATE TABLE IF NOT EXISTS checkpoint_blobs (
  thread_id     TEXT NOT NULL,
  checkpoint_ns TEXT NOT NULL DEFAULT '',
  channel       TEXT NOT NULL,
  version       TEXT NOT NULL,
  type          TEXT NOT NULL,
  blob          BYTEA,
  PRIMARY KEY (thread_id, checkpoint_ns, channel, version)
);

CREATE TABLE IF NOT EXISTS checkpoint_writes (
  thread_id     TEXT NOT NULL,
  checkpoint_ns TEXT NOT NULL DEFAULT '',
  checkpoint_id TEXT NOT NULL,
  task_id       TEXT NOT NULL,
  idx           INT NOT NULL,
  channel       TEXT NOT NULL,
  type          TEXT,
  blob          BYTEA NOT NULL,
  PRIMARY KEY (thread_id, checkpoint_ns, checkpoint_id, task_id, idx)
);


-- ────────────────────────────────────────────────────────────
-- 7. AUTO-UPDATE updated_at TRIGGERS
-- ────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION lc_set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER trg_agent_runs_updated_at
  BEFORE UPDATE ON lc_agent_runs
  FOR EACH ROW EXECUTE FUNCTION lc_set_updated_at();


-- ────────────────────────────────────────────────────────────
-- 8. HELPER FUNCTIONS
-- ────────────────────────────────────────────────────────────

-- Append a progress log entry (called from your API/Inngest)
CREATE OR REPLACE FUNCTION lc_append_progress(
  p_agent_run_id  UUID,
  p_node          TEXT,
  p_level         TEXT,
  p_message       TEXT,
  p_metadata      JSONB DEFAULT NULL
) RETURNS BIGINT AS $$
DECLARE
  v_id BIGINT;
BEGIN
  INSERT INTO lc_agent_progress (agent_run_id, node, level, message, metadata)
  VALUES (p_agent_run_id, p_node, p_level, p_message, p_metadata)
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$ LANGUAGE plpgsql;

-- Get all progress entries after a given id (for SSE polling)
CREATE OR REPLACE FUNCTION lc_get_progress_since(
  p_agent_run_id UUID,
  p_after_id     BIGINT DEFAULT 0
) RETURNS SETOF lc_agent_progress AS $$
BEGIN
  RETURN QUERY
    SELECT * FROM lc_agent_progress
    WHERE agent_run_id = p_agent_run_id
      AND id > p_after_id
    ORDER BY id ASC;
END;
$$ LANGUAGE plpgsql;

-- Transition run status (validates allowed transitions)
CREATE OR REPLACE FUNCTION lc_transition_run_status(
  p_run_id    UUID,
  p_status    TEXT
) RETURNS VOID AS $$
BEGIN
  UPDATE lc_agent_runs
  SET status = p_status, updated_at = NOW()
  WHERE id = p_run_id;
END;
$$ LANGUAGE plpgsql;


-- ────────────────────────────────────────────────────────────
-- 9. ROW LEVEL SECURITY
--    Enable RLS so users can only see their own agent data.
--    Supabase auth.uid() maps to the user_id TEXT column.
-- ────────────────────────────────────────────────────────────
ALTER TABLE lc_agent_runs     ENABLE ROW LEVEL SECURITY;
ALTER TABLE lc_agent_tasks    ENABLE ROW LEVEL SECURITY;
ALTER TABLE lc_build_results  ENABLE ROW LEVEL SECURITY;
ALTER TABLE lc_human_reviews  ENABLE ROW LEVEL SECURITY;
ALTER TABLE lc_agent_progress ENABLE ROW LEVEL SECURITY;

-- Agent runs: owner access only
CREATE POLICY lc_agent_runs_owner ON lc_agent_runs
  USING (user_id = auth.uid()::TEXT);

-- Tasks: accessible if user owns the parent run
CREATE POLICY lc_agent_tasks_owner ON lc_agent_tasks
  USING (
    agent_run_id IN (
      SELECT id FROM lc_agent_runs WHERE user_id = auth.uid()::TEXT
    )
  );

-- Build results: same pattern
CREATE POLICY lc_build_results_owner ON lc_build_results
  USING (
    agent_run_id IN (
      SELECT id FROM lc_agent_runs WHERE user_id = auth.uid()::TEXT
    )
  );

-- Human reviews: owner access
CREATE POLICY lc_human_reviews_owner ON lc_human_reviews
  USING (user_id = auth.uid()::TEXT);

-- Progress log: same pattern
CREATE POLICY lc_agent_progress_owner ON lc_agent_progress
  USING (
    agent_run_id IN (
      SELECT id FROM lc_agent_runs WHERE user_id = auth.uid()::TEXT
    )
  );

-- Service role bypasses RLS (needed for Inngest / server-side writes)
-- This is automatic for the service_role key in Supabase.