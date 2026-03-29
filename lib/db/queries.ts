import pool from "@/lib/db"
import type { ChatSession, FileRow, MessageRow, Project } from "@/lib/types"

export type WebContainerQueueType = "run-command" | "install-packages" | "restart-vite"

export interface WebContainerQueueItem {
  id: string
  sandbox_id: string
  queue_type: WebContainerQueueType
  command: string | null
  args: string[]
  cwd: string | null
  created_at: string
  consumed_at: string | null
}

async function cleanupWebContainerQueue(): Promise<void> {
  await pool.query(
    `DELETE FROM lc_webcontainer_queue
     WHERE (consumed_at IS NOT NULL AND consumed_at < NOW() - INTERVAL '24 hours')
        OR (consumed_at IS NULL AND created_at < NOW() - INTERVAL '2 hours')`
  )
}

export async function enqueueWebContainerCommand(input: {
  id: string
  sandboxId: string
  queueType: WebContainerQueueType
  command?: string | null
  args?: string[]
  cwd?: string | null
}): Promise<void> {
  await pool.query(
    `INSERT INTO lc_webcontainer_queue (id, sandbox_id, queue_type, command, args, cwd)
     VALUES ($1, $2, $3, $4, $5::jsonb, $6)`,
    [
      input.id,
      input.sandboxId,
      input.queueType,
      input.command ?? null,
      JSON.stringify(input.args ?? []),
      input.cwd ?? null,
    ]
  )

  // Fire-and-forget cleanup to keep table size bounded.
  cleanupWebContainerQueue().catch(() => {})
}

export async function dequeueWebContainerCommands(input: {
  sandboxId: string
  queueType: WebContainerQueueType
  limit?: number
}): Promise<WebContainerQueueItem[]> {
  const limit = Math.max(1, Math.min(input.limit ?? 50, 100))
  const { rows } = await pool.query(
    `WITH next_items AS (
       SELECT id
       FROM lc_webcontainer_queue
       WHERE sandbox_id = $1
         AND queue_type = $2
         AND consumed_at IS NULL
       ORDER BY created_at ASC
       LIMIT $3
       FOR UPDATE SKIP LOCKED
     )
     UPDATE lc_webcontainer_queue q
     SET consumed_at = NOW()
     FROM next_items
     WHERE q.id = next_items.id
     RETURNING q.id, q.sandbox_id, q.queue_type, q.command, q.args, q.cwd, q.created_at, q.consumed_at`,
    [input.sandboxId, input.queueType, limit]
  )

  return rows.map((row) => ({
    id: row.id,
    sandbox_id: row.sandbox_id,
    queue_type: row.queue_type,
    command: row.command,
    args: Array.isArray(row.args) ? row.args : [],
    cwd: row.cwd,
    created_at: row.created_at,
    consumed_at: row.consumed_at,
  }))
}

// ── Projects ──

export async function getProjects(userId: string): Promise<Project[]> {
  const { rows } = await pool.query(
    `SELECT * FROM lc_projects WHERE user_id = $1 ORDER BY updated_at DESC`,
    [userId]
  )
  return rows
}

export async function getProject(id: string): Promise<Project | null> {
  const { rows } = await pool.query(
    `SELECT * FROM lc_projects WHERE id = $1`,
    [id]
  )
  return rows[0] ?? null
}

export async function createProject(
  userId: string,
  name: string,
  description = ""
): Promise<Project> {
  const { rows } = await pool.query(
    `INSERT INTO lc_projects (user_id, name, description)
     VALUES ($1, $2, $3)
     RETURNING *`,
    [userId, name, description]
  )
  return rows[0]
}

export async function updateProject(
  id: string,
  updates: { name?: string; description?: string }
): Promise<Project> {
  const fields: string[] = []
  const values: unknown[] = []
  let i = 1

  if (updates.name !== undefined) {
    fields.push(`name = $${i++}`)
    values.push(updates.name)
  }
  if (updates.description !== undefined) {
    fields.push(`description = $${i++}`)
    values.push(updates.description)
  }
  fields.push(`updated_at = NOW()`)
  values.push(id)

  const { rows } = await pool.query(
    `UPDATE lc_projects SET ${fields.join(", ")} WHERE id = $${i} RETURNING *`,
    values
  )
  return rows[0]
}

export async function deleteProject(id: string): Promise<void> {
  await pool.query(`DELETE FROM lc_projects WHERE id = $1`, [id])
}

// ── Files ──

export async function getProjectFiles(projectId: string): Promise<FileRow[]> {
  const { rows } = await pool.query(
    `SELECT * FROM lc_files WHERE project_id = $1 ORDER BY file_path`,
    [projectId]
  )
  return rows
}

export async function upsertFile(
  projectId: string,
  filePath: string,
  content: string
): Promise<void> {
  await pool.query(`SELECT lc_upsert_file($1, $2, $3)`, [
    projectId,
    filePath,
    content,
  ])
}

export async function upsertFiles(
  projectId: string,
  files: Record<string, string>
): Promise<void> {
  const client = await pool.connect()
  try {
    await client.query("BEGIN")
    for (const [filePath, content] of Object.entries(files)) {
      await client.query(`SELECT lc_upsert_file($1, $2, $3)`, [
        projectId,
        filePath,
        content,
      ])
    }
    await client.query("COMMIT")
  } catch (err) {
    await client.query("ROLLBACK")
    throw err
  } finally {
    client.release()
  }
}

export async function deleteFile(
  projectId: string,
  filePath: string
): Promise<void> {
  await pool.query(
    `DELETE FROM lc_files WHERE project_id = $1 AND file_path = $2`,
    [projectId, filePath]
  )
}

// ── Chat Sessions ──

export async function getChatSessions(
  projectId: string
): Promise<ChatSession[]> {
  const { rows } = await pool.query(
    `SELECT * FROM lc_chat_sessions WHERE project_id = $1 ORDER BY updated_at DESC`,
    [projectId]
  )
  return rows
}

export async function createChatSession(
  projectId: string,
  title = "New Chat"
): Promise<ChatSession> {
  const { rows } = await pool.query(
    `INSERT INTO lc_chat_sessions (project_id, title)
     VALUES ($1, $2)
     RETURNING *`,
    [projectId, title]
  )
  return rows[0]
}

export async function updateChatSessionTitle(
  sessionId: string,
  title: string
): Promise<void> {
  await pool.query(
    `UPDATE lc_chat_sessions SET title = $1, updated_at = NOW() WHERE id = $2`,
    [title, sessionId]
  )
}

export async function deleteChatSession(sessionId: string): Promise<void> {
  await pool.query(`DELETE FROM lc_chat_sessions WHERE id = $1`, [sessionId])
}

// ── Messages ──

export async function getSessionMessages(
  sessionId: string
): Promise<MessageRow[]> {
  const { rows } = await pool.query(
    `SELECT * FROM lc_messages WHERE chat_session_id = $1 ORDER BY created_at ASC`,
    [sessionId]
  )
  return rows
}

export async function addMessage(
  projectId: string,
  chatSessionId: string,
  role: MessageRow["role"],
  content: string,
  toolCalls?: MessageRow["tool_calls"],
  toolResults?: MessageRow["tool_results"]
): Promise<MessageRow> {
  const { rows } = await pool.query(
    `INSERT INTO lc_messages (project_id, chat_session_id, role, content, tool_calls, tool_results)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [
      projectId,
      chatSessionId,
      role,
      content,
      toolCalls ? JSON.stringify(toolCalls) : null,
      toolResults ? JSON.stringify(toolResults) : null,
    ]
  )
  return rows[0]
}

export async function updateProjectTimestamp(id: string): Promise<void> {
  await pool.query(
    `UPDATE lc_projects SET updated_at = NOW() WHERE id = $1`,
    [id]
  )
}

export async function getUserDailyMessageCount(userId: string): Promise<number> {
  const { rows } = await pool.query(
    `SELECT COUNT(*)::int as count
     FROM lc_messages m
     JOIN lc_projects p ON m.project_id = p.id
     WHERE p.user_id = $1
       AND m.role = 'user'
       AND m.created_at >= NOW() - INTERVAL '24 hours'`,
    [userId]
  )
  return rows[0]?.count || 0
}
