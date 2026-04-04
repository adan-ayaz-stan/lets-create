// lib/db/queries.ts
/**
 * lib/db/queries.ts
 *
 * All database access for the Let's Create builder.
 * Uses the user-session-scoped Supabase server client (anon/publishable key),
 * so RLS still applies to server-side calls.
 *
 * Import the user-scoped client from @/lib/server for anything
 * that should respect RLS (e.g. direct client reads).
 */

import { createClient } from "@/lib/server" // user-session-scoped client (RLS enforced)
import type { Database } from "../database.types"

type Project = Database["public"]["Tables"]["lc_projects"]["Row"]
type ProjectFile = Database["public"]["Tables"]["lc_files"]["Row"]
type ChatSession = Database["public"]["Tables"]["lc_chat_sessions"]["Row"]
type Message = Database["public"]["Tables"]["lc_messages"]["Row"]
type AgentRun = Database["public"]["Tables"]["lc_agent_runs"]["Row"]
type AgentRunStatus =
  Database["public"]["Tables"]["lc_agent_runs"]["Row"]["status"]
type AgentTask = Database["public"]["Tables"]["lc_agent_tasks"]["Row"]
type AgentTaskStatus =
  Database["public"]["Tables"]["lc_agent_tasks"]["Row"]["status"]
type BuildResult = Database["public"]["Tables"]["lc_build_results"]["Row"]
type BuildResultError =
  Database["public"]["Tables"]["lc_build_results"]["Row"]["errors"]
type HumanReview = Database["public"]["Tables"]["lc_human_reviews"]["Row"]
type ProgressLevel =
  Database["public"]["Tables"]["lc_agent_progress"]["Row"]["level"]
type AgentProgress = Database["public"]["Tables"]["lc_agent_progress"]["Row"]

// ─── Helpers ─────────────────────────────────────────────────────────────────

function unwrap<T>(data: T | null, error: { message: string } | null): T {
  if (error) throw new Error(error.message)
  if (data === null) throw new Error("No data returned")
  return data
}

// ─── Projects ─────────────────────────────────────────────────────────────────

export async function getProjects(userId: string): Promise<Project[]> {
  const db = await createClient()
  const { data, error } = await db
    .from("lc_projects")
    .select("*")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false })
  return unwrap(data, error) as Project[]
}

export async function getProject(id: string): Promise<Project | null> {
  const db = await createClient()
  const { data, error } = await db
    .from("lc_projects")
    .select("*")
    .eq("id", id)
    .single()
  if (error?.code === "PGRST116") return null // not found
  return unwrap(data, error) as Project
}

export async function createProject(
  userId: string,
  name: string,
  description = ""
): Promise<Project> {
  const db = await createClient()
  const { data, error } = await db
    .from("lc_projects")
    .insert({ user_id: userId, name, description })
    .select()
    .single()
  return unwrap(data, error) as Project
}

export async function updateProject(
  id: string,
  updates: Partial<Pick<Project, "name" | "description">>
): Promise<Project> {
  const db = await createClient()
  const { data, error } = await db
    .from("lc_projects")
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select()
    .single()
  return unwrap(data, error) as Project
}

export async function deleteProject(id: string): Promise<void> {
  const db = await createClient()
  const { error } = await db.from("lc_projects").delete().eq("id", id)
  if (error) throw new Error(error.message)
}

// ─── Project Files ────────────────────────────────────────────────────────────

export async function getProjectFiles(
  projectId: string
): Promise<ProjectFile[]> {
  const db = await createClient()
  const { data, error } = await db
    .from("lc_files")
    .select("*")
    .eq("project_id", projectId)
    .order("file_path")
  return unwrap(data, error) as ProjectFile[]
}

export async function upsertProjectFile(
  projectId: string,
  filePath: string,
  content: string
): Promise<void> {
  const db = await createClient()
  const { error } = await db.rpc("lc_upsert_file", {
    p_project_id: projectId,
    p_file_path: filePath,
    p_content: content,
  })
  if (error) throw new Error(error.message)
}

export async function upsertProjectFiles(
  projectId: string,
  files: Record<string, string>
): Promise<void> {
  // Batch upsert — runs all inserts in parallel
  await Promise.all(
    Object.entries(files).map(([path, content]) =>
      upsertProjectFile(projectId, path, content)
    )
  )
}

export async function deleteProjectFile(
  projectId: string,
  filePath: string
): Promise<void> {
  const db = await createClient()
  const { error } = await db
    .from("lc_files")
    .delete()
    .eq("project_id", projectId)
    .eq("file_path", filePath)
  if (error) throw new Error(error.message)
}

// ─── Chat Sessions ────────────────────────────────────────────────────────────

export async function getChatSessions(
  projectId: string
): Promise<ChatSession[]> {
  const db = await createClient()
  const { data, error } = await db
    .from("lc_chat_sessions")
    .select("*")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false })
  return unwrap(data, error) as ChatSession[]
}

export async function getChatSession(
  sessionId: string
): Promise<ChatSession | null> {
  const db = await createClient()
  const { data, error } = await db
    .from("lc_chat_sessions")
    .select("*")
    .eq("id", sessionId)
    .single()
  if (error?.code === "PGRST116") return null
  return unwrap(data, error) as ChatSession
}

export async function createChatSession(
  projectId: string,
  title = "New Chat"
): Promise<ChatSession> {
  const db = await createClient()
  const { data, error } = await db
    .from("lc_chat_sessions")
    .insert({ project_id: projectId, title })
    .select()
    .single()
  return unwrap(data, error) as ChatSession
}

export async function updateChatSessionTitle(
  sessionId: string,
  title: string
): Promise<void> {
  const db = await createClient()
  const { error } = await db
    .from("lc_chat_sessions")
    .update({ title, updated_at: new Date().toISOString() })
    .eq("id", sessionId)
  if (error) throw new Error(error.message)
}

export async function deleteChatSession(sessionId: string): Promise<void> {
  const db = await createClient()
  const { error } = await db
    .from("lc_chat_sessions")
    .delete()
    .eq("id", sessionId)
  if (error) throw new Error(error.message)
}

// ─── Messages ─────────────────────────────────────────────────────────────────

export async function getSessionMessages(
  sessionId: string
): Promise<Message[]> {
  const db = await createClient()
  const { data, error } = await db
    .from("lc_messages")
    .select("*")
    .eq("chat_session_id", sessionId)
    .order("created_at", { ascending: true })
  return unwrap(data, error) as Message[]
}

export async function addMessage(
  projectId: string,
  sessionId: string,
  role: Message["role"],
  content: string,
  toolCalls?: unknown,
  toolResults?: unknown
): Promise<Message> {
  const db = await createClient()
  const { data, error } = await db
    .from("lc_messages")
    .insert({
      project_id: projectId,
      chat_session_id: sessionId,
      role,
      content,
      tool_calls: toolCalls ?? null,
      tool_results: toolResults ?? null,
    })
    .select()
    .single()
  return unwrap(data, error) as Message
}

export async function getUserDailyMessageCount(
  userId: string
): Promise<number> {
  const db = await createClient()
  const startOfDay = new Date()
  startOfDay.setHours(0, 0, 0, 0)

  // Fetch project IDs for the user
  const { data: projectData, error: projectError } = await db
    .from("lc_projects")
    .select("id")
    .eq("user_id", userId)
  if (projectError) throw new Error(projectError.message)
  const projectIds = projectData?.map((p) => p.id) ?? []

  // Fetch chat session IDs for those projects
  const { data: sessionData, error: sessionError } = await db
    .from("lc_chat_sessions")
    .select("id")
    .in("project_id", projectIds)
  if (sessionError) throw new Error(sessionError.message)
  const sessionIds = sessionData?.map((s) => s.id) ?? []

  // Now fetch message count for those sessions
  const { count, error } = await db
    .from("lc_messages")
    .select("id", { count: "exact", head: true })
    .eq("role", "user")
    .gte("created_at", startOfDay.toISOString())
    .in("chat_session_id", sessionIds)

  if (error) throw new Error(error.message)
  return count ?? 0
}

// ─── Agent Runs ───────────────────────────────────────────────────────────────

export async function createAgentRun(params: {
  projectId: string
  chatSessionId: string
  userId: string
  userPrompt: string
  inngestJobId?: string
  langgraphThreadId?: string
}): Promise<AgentRun> {
  const db = await createClient()
  const { data, error } = await db
    .from("lc_agent_runs")
    .insert({
      project_id: params.projectId,
      chat_session_id: params.chatSessionId,
      user_id: params.userId,
      user_prompt: params.userPrompt,
      inngest_job_id: params.inngestJobId ?? null,
      langgraph_thread_id: params.langgraphThreadId ?? null,
      status: "queued",
    })
    .select()
    .single()
  return unwrap(data, error) as AgentRun
}

export async function getAgentRun(runId: string): Promise<AgentRun | null> {
  const db = await createClient()
  const { data, error } = await db
    .from("lc_agent_runs")
    .select("*")
    .eq("id", runId)
    .single()
  if (error?.code === "PGRST116") return null
  return unwrap(data, error) as AgentRun
}

export async function getAgentRunByThreadId(
  threadId: string
): Promise<AgentRun | null> {
  const db = await createClient()
  const { data, error } = await db
    .from("lc_agent_runs")
    .select("*")
    .eq("langgraph_thread_id", threadId)
    .single()
  if (error?.code === "PGRST116") return null
  return unwrap(data, error) as AgentRun
}

export async function getProjectAgentRuns(
  projectId: string,
  limit = 20
): Promise<AgentRun[]> {
  const db = await createClient()
  const { data, error } = await db
    .from("lc_agent_runs")
    .select("*")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false })
    .limit(limit)
  return unwrap(data, error) as AgentRun[]
}

export async function getLatestAgentRunForSession(
  projectId: string,
  sessionId: string
): Promise<AgentRun | null> {
  const db = await createClient()
  const { data, error } = await db
    .from("lc_agent_runs")
    .select("*")
    .eq("project_id", projectId)
    .eq("chat_session_id", sessionId)
    .order("created_at", { ascending: false })
    .limit(1)
    .single()

  if (error?.code === "PGRST116") return null
  return unwrap(data, error) as AgentRun
}

export async function updateAgentRunStatus(
  runId: string,
  status: AgentRunStatus,
  extras?: {
    errorSummary?: string
    fixAttempts?: number
    inngestJobId?: string
    langgraphThreadId?: string
  }
): Promise<void> {
  const db = await createClient()
  const update: Record<string, unknown> = { status }
  if (extras?.errorSummary !== undefined)
    update.error_summary = extras.errorSummary
  if (extras?.fixAttempts !== undefined)
    update.fix_attempts = extras.fixAttempts
  if (extras?.inngestJobId !== undefined)
    update.inngest_job_id = extras.inngestJobId
  if (extras?.langgraphThreadId !== undefined)
    update.langgraph_thread_id = extras.langgraphThreadId

  const { error } = await db
    .from("lc_agent_runs")
    .update(update)
    .eq("id", runId)
  if (error) throw new Error(error.message)
}

// ─── Agent Tasks ──────────────────────────────────────────────────────────────

export async function createAgentTasks(
  tasks: Array<{
    agentRunId: string
    description: string
    targetFile: string
    filesToRead?: string[]
    blockTemplate?: string
    executionLayer?: number
  }>
): Promise<AgentTask[]> {
  const db = await createClient()
  const rows = tasks.map((t) => ({
    agent_run_id: t.agentRunId,
    description: t.description,
    target_file: t.targetFile,
    files_to_read: t.filesToRead ?? [],
    block_template: t.blockTemplate ?? null,
    execution_layer: t.executionLayer ?? 0,
  }))

  const { data, error } = await db.from("lc_agent_tasks").insert(rows).select()
  return unwrap(data, error) as AgentTask[]
}

export async function setAgentTaskDependencies(
  dependencies: Array<{
    taskId: string
    dependsOnTaskIds: string[]
  }>
): Promise<void> {
  if (dependencies.length === 0) return

  const db = await createClient()
  await Promise.all(
    dependencies.map(async ({ taskId, dependsOnTaskIds }) => {
      const { error } = await db
        .from("lc_agent_tasks")
        .update({ depends_on: dependsOnTaskIds })
        .eq("id", taskId)

      if (error) throw new Error(error.message)
    })
  )
}

export async function getAgentTasks(runId: string): Promise<AgentTask[]> {
  const db = await createClient()
  const { data, error } = await db
    .from("lc_agent_tasks")
    .select("*")
    .eq("agent_run_id", runId)
    .order("execution_layer")
    .order("created_at")
  return unwrap(data, error) as AgentTask[]
}

export async function updateAgentTaskStatus(
  taskId: string,
  status: AgentTaskStatus,
  extras?: {
    outputSummary?: string
    errorDetail?: string
  }
): Promise<void> {
  const db = await createClient()
  const update: Record<string, unknown> = { status }
  if (status === "in_progress") update.started_at = new Date().toISOString()
  if (status === "done" || status === "failed" || status === "skipped") {
    update.completed_at = new Date().toISOString()
  }
  if (extras?.outputSummary !== undefined)
    update.output_summary = extras.outputSummary
  if (extras?.errorDetail !== undefined)
    update.error_detail = extras.errorDetail

  const { error } = await db
    .from("lc_agent_tasks")
    .update(update)
    .eq("id", taskId)
  if (error) throw new Error(error.message)
}

// ─── Build Results ────────────────────────────────────────────────────────────

export async function createBuildResult(params: {
  agentRunId: string
  attempt: number
  checkType: "typecheck" | "build"
  success: boolean
  exitCode?: number
  rawOutput?: string
  errors?: BuildResultError[]
}): Promise<BuildResult> {
  const db = await createClient()
  const { data, error } = await db
    .from("lc_build_results")
    .insert({
      agent_run_id: params.agentRunId,
      attempt: params.attempt,
      check_type: params.checkType,
      success: params.success,
      exit_code: params.exitCode ?? null,
      raw_output: params.rawOutput ?? null,
      errors: params.errors ?? [],
    })
    .select()
    .single()
  return unwrap(data, error) as BuildResult
}

export async function getBuildResults(runId: string): Promise<BuildResult[]> {
  const db = await createClient()
  const { data, error } = await db
    .from("lc_build_results")
    .select("*")
    .eq("agent_run_id", runId)
    .order("attempt")
  return unwrap(data, error) as BuildResult[]
}

export async function getLatestBuildResult(
  runId: string
): Promise<BuildResult | null> {
  const db = await createClient()
  const { data, error } = await db
    .from("lc_build_results")
    .select("*")
    .eq("agent_run_id", runId)
    .order("attempt", { ascending: false })
    .limit(1)
    .single()
  if (error?.code === "PGRST116") return null
  return unwrap(data, error) as BuildResult
}

// ─── Human Reviews ────────────────────────────────────────────────────────────

export async function createHumanReview(params: {
  agentRunId: string
  userId: string
  reviewPrompt: string
  filesChanged: string[]
  buildSummary?: unknown
}): Promise<HumanReview> {
  const db = await createClient()
  const { data, error } = await db
    .from("lc_human_reviews")
    .insert({
      agent_run_id: params.agentRunId,
      user_id: params.userId,
      review_prompt: params.reviewPrompt,
      files_changed: params.filesChanged,
      build_summary: params.buildSummary ?? null,
    })
    .select()
    .single()
  return unwrap(data, error) as HumanReview
}

export async function getPendingHumanReview(
  runId: string
): Promise<HumanReview | null> {
  const db = await createClient()
  const { data, error } = await db
    .from("lc_human_reviews")
    .select("*")
    .eq("agent_run_id", runId)
    .eq("decision", "pending")
    .order("created_at", { ascending: false })
    .limit(1)
    .single()
  if (error?.code === "PGRST116") return null
  return unwrap(data, error) as HumanReview
}

export async function getUserPendingReviews(
  userId: string
): Promise<HumanReview[]> {
  const db = await createClient()
  const { data, error } = await db
    .from("lc_human_reviews")
    .select("*, lc_agent_runs(project_id, user_prompt)")
    .eq("user_id", userId)
    .eq("decision", "pending")
    .order("created_at", { ascending: false })
  return unwrap(data, error) as HumanReview[]
}

export async function resolveHumanReview(
  reviewId: string,
  decision: "approved" | "rejected",
  feedback?: string
): Promise<HumanReview> {
  const db = await createClient()
  const { data, error } = await db
    .from("lc_human_reviews")
    .update({
      decision,
      feedback: feedback ?? null,
      decided_at: new Date().toISOString(),
    })
    .eq("id", reviewId)
    .select()
    .single()
  return unwrap(data, error) as HumanReview
}

// ─── Agent Progress ───────────────────────────────────────────────────────────

export async function appendProgress(params: {
  agentRunId: string
  node: string
  level: ProgressLevel
  message: string
  metadata?: Record<string, unknown>
}): Promise<AgentProgress> {
  const db = await createClient()
  const { data, error } = await db
    .from("lc_agent_progress")
    .insert({
      agent_run_id: params.agentRunId,
      node: params.node,
      level: params.level,
      message: params.message,
      metadata: params.metadata ?? null,
    })
    .select()
    .single()
  return unwrap(data, error) as AgentProgress
}

/**
 * Fetch all progress entries after `afterId`.
 * Used by the SSE endpoint to stream incremental updates.
 * Pass afterId = 0 to get everything from the start.
 */
export async function getProgressSince(
  agentRunId: string,
  afterId = 0
): Promise<AgentProgress[]> {
  const db = await createClient()
  const { data, error } = await db
    .from("lc_agent_progress")
    .select("*")
    .eq("agent_run_id", agentRunId)
    .gt("id", afterId)
    .order("id", { ascending: true })
  return unwrap(data, error) as AgentProgress[]
}

export async function getFullProgressLog(
  agentRunId: string
): Promise<AgentProgress[]> {
  return getProgressSince(agentRunId, 0)
}
