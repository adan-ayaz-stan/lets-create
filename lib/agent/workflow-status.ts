// lib/agent/workflow-status.ts
import {
  getAgentTasks,
  getFullProgressLog,
  getLatestAgentRunForSession,
} from "@/lib/db/queries"

type WorkflowTaskView = {
  id: string
  description: string
  status: "pending" | "in_progress" | "done" | "failed"
}

type NodeTiming = {
  node: string
  eventCount: number
  firstSeenAt: string
  lastSeenAt: string
  durationMs: number
}

export type WorkflowLiveStatus = {
  runId: string
  projectId: string
  sessionId: string
  status: "running" | "completed" | "failed"
  currentNode: string | null
  currentTaskId: string | null
  currentTaskDescription: string | null
  tasks: WorkflowTaskView[]
  progressLog: string[]
  startedAt: number
  updatedAt: number
  durationMs: number
  nodeTimings: NodeTiming[]
  summary?: string
  error?: string
}

function toMillis(value: string | null): number {
  if (!value) return Date.now()
  const asMillis = Date.parse(value)
  return Number.isFinite(asMillis) ? asMillis : Date.now()
}

function toLiveStatus(
  run: {
    id: string
    project_id: string
    chat_session_id: string
    status: string
    error_summary: string | null
    created_at: string
    updated_at: string
  },
  tasks: Array<{
    id: string
    description: string
    status: string
    started_at: string | null
  }>,
  progressRows: Array<{ node: string; message: string; created_at: string }>
): WorkflowLiveStatus {
  const startedAt = toMillis(run.created_at)
  const updatedAt = toMillis(run.updated_at)
  const durationMs = Math.max(0, updatedAt - startedAt)

  const normalizedStatus: WorkflowLiveStatus["status"] =
    run.status === "completed"
      ? "completed"
      : run.status === "failed"
        ? "failed"
        : "running"

  const currentTask = [...tasks]
    .filter((task) => task.status === "in_progress")
    .sort((a, b) => toMillis(b.started_at) - toMillis(a.started_at))[0]

  const currentNode =
    progressRows.length > 0 ? progressRows[progressRows.length - 1].node : null

  const progressLog = progressRows
    .slice(-100)
    .map((entry) => `[${entry.node}] ${entry.message}`)

  const timingsByNode = new Map<
    string,
    { first: number; last: number; count: number }
  >()

  for (const row of progressRows) {
    const createdAt = toMillis(row.created_at)
    const existing = timingsByNode.get(row.node)
    if (!existing) {
      timingsByNode.set(row.node, {
        first: createdAt,
        last: createdAt,
        count: 1,
      })
      continue
    }

    timingsByNode.set(row.node, {
      first: Math.min(existing.first, createdAt),
      last: Math.max(existing.last, createdAt),
      count: existing.count + 1,
    })
  }

  const nodeTimings: NodeTiming[] = [...timingsByNode.entries()]
    .map(([node, stats]) => ({
      node,
      eventCount: stats.count,
      firstSeenAt: new Date(stats.first).toISOString(),
      lastSeenAt: new Date(stats.last).toISOString(),
      durationMs: Math.max(0, stats.last - stats.first),
    }))
    .sort((a, b) => a.firstSeenAt.localeCompare(b.firstSeenAt))

  return {
    runId: run.id,
    projectId: run.project_id,
    sessionId: run.chat_session_id,
    status: normalizedStatus,
    currentNode,
    currentTaskId: currentTask?.id || null,
    currentTaskDescription: currentTask?.description || null,
    tasks: tasks.map((task) => ({
      id: task.id,
      description: task.description,
      status:
        task.status === "in_progress" ||
        task.status === "done" ||
        task.status === "failed"
          ? task.status
          : task.status === "completed"
            ? "done"
            : "pending",
    })),
    progressLog,
    startedAt,
    updatedAt,
    durationMs,
    nodeTimings,
    summary: progressLog[progressLog.length - 1],
    error: run.error_summary || undefined,
  }
}

export async function getWorkflowStatus(params: {
  projectId: string
  sessionId: string
}): Promise<WorkflowLiveStatus | null> {
  const run = await getLatestAgentRunForSession(
    params.projectId,
    params.sessionId
  )
  if (!run) return null

  const [tasks, progressRows] = await Promise.all([
    getAgentTasks(run.id),
    getFullProgressLog(run.id),
  ])

  return toLiveStatus(run, tasks, progressRows)
}
