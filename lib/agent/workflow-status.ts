type WorkflowTaskView = {
  id: string
  description: string
  status: "pending" | "in_progress" | "done" | "failed"
}

export type WorkflowLiveStatus = {
  runKey: string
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
  summary?: string
  error?: string
}

type NodeUpdate = {
  nodeName: string
  currentTaskId: string | null
  currentTaskDescription: string | null
  tasks: WorkflowTaskView[]
  progressLog: string[]
}

const WORKFLOW_STATUS_TTL_MS = 15 * 60 * 1000
const workflowStatusMap = new Map<string, WorkflowLiveStatus>()

function cleanupExpiredEntries(now: number) {
  for (const [key, value] of workflowStatusMap.entries()) {
    if (now - value.updatedAt > WORKFLOW_STATUS_TTL_MS) {
      workflowStatusMap.delete(key)
    }
  }
}

export function buildWorkflowRunKey(projectId: string, sessionId: string) {
  return `${projectId}:${sessionId}`
}

export function beginWorkflowStatus(args: {
  runKey: string
  projectId: string
  sessionId: string
}) {
  const now = Date.now()
  cleanupExpiredEntries(now)

  workflowStatusMap.set(args.runKey, {
    runKey: args.runKey,
    projectId: args.projectId,
    sessionId: args.sessionId,
    status: "running",
    currentNode: "pmAgent",
    currentTaskId: null,
    currentTaskDescription: null,
    tasks: [],
    progressLog: ["Workflow started."],
    startedAt: now,
    updatedAt: now,
    durationMs: 0,
  })
}

export function updateWorkflowNodeStatus(
  runKey: string | null,
  update: NodeUpdate
) {
  if (!runKey) return
  const existing = workflowStatusMap.get(runKey)
  if (!existing) return

  const now = Date.now()
  const mergedProgressLog = [...existing.progressLog]
  for (const item of update.progressLog) {
    if (!item) continue
    if (mergedProgressLog[mergedProgressLog.length - 1] !== item) {
      mergedProgressLog.push(item)
    }
  }

  workflowStatusMap.set(runKey, {
    ...existing,
    status: "running",
    currentNode: update.nodeName,
    currentTaskId: update.currentTaskId,
    currentTaskDescription: update.currentTaskDescription,
    tasks: update.tasks,
    progressLog: mergedProgressLog,
    updatedAt: now,
    durationMs: now - existing.startedAt,
  })
}

export function completeWorkflowStatus(args: {
  runKey: string
  summary: string
  progressLog?: string[]
}) {
  const existing = workflowStatusMap.get(args.runKey)
  if (!existing) return

  const now = Date.now()
  workflowStatusMap.set(args.runKey, {
    ...existing,
    status: "completed",
    summary: args.summary,
    progressLog: args.progressLog?.length
      ? [...existing.progressLog, ...args.progressLog]
      : existing.progressLog,
    currentNode: null,
    updatedAt: now,
    durationMs: now - existing.startedAt,
  })
}

export function failWorkflowStatus(args: { runKey: string; error: string }) {
  const existing = workflowStatusMap.get(args.runKey)
  if (!existing) return

  const now = Date.now()
  workflowStatusMap.set(args.runKey, {
    ...existing,
    status: "failed",
    error: args.error,
    currentNode: null,
    progressLog: [...existing.progressLog, `Workflow failed: ${args.error}`],
    updatedAt: now,
    durationMs: now - existing.startedAt,
  })
}

export function getWorkflowStatus(runKey: string): WorkflowLiveStatus | null {
  const now = Date.now()
  cleanupExpiredEntries(now)
  return workflowStatusMap.get(runKey) || null
}
