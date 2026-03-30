import {
  deleteProjectFile,
  getProjectFiles,
  upsertProjectFiles,
} from "@/lib/db/queries"
import { workflowGraph } from "./graph"
import { withExponentialBackoff } from "./retry-utils"
import { AgentState } from "./state"
import {
  beginWorkflowStatus,
  buildWorkflowRunKey,
  completeWorkflowStatus,
  failWorkflowStatus,
} from "./workflow-status"

type WorkflowInput = {
  projectId: string
  sessionId: string
  userPrompt: string
}

export type AutonomousWorkflowResult = {
  success: boolean
  changedFiles: string[]
  deletedFiles: string[]
  progressLog: string[]
  summary: string
  durationMs: number
  fixAttempts: number
  buildResult: {
    success: boolean
    errors: Array<{
      file: string
      line?: number
      message: string
      code?: string
    }>
    attempt: number
  } | null
}

function toSnapshot(files: Array<{ file_path: string; content: string }>) {
  const snapshot: Record<string, string> = {}
  for (const file of files) {
    snapshot[file.file_path] = file.content
  }
  return snapshot
}

function buildSummary(args: {
  changedFiles: string[]
  deletedFiles: string[]
  progressLog: string[]
  success: boolean
  durationMs: number
  buildResult: AutonomousWorkflowResult["buildResult"]
}) {
  const {
    changedFiles,
    deletedFiles,
    progressLog,
    success,
    buildResult,
    durationMs,
  } = args

  const statusLine = success
    ? "Autonomous workflow completed successfully."
    : "Autonomous workflow completed with verification errors."

  const changedLine =
    changedFiles.length > 0
      ? `Changed files (${changedFiles.length}): ${changedFiles.join(", ")}`
      : "Changed files: none"

  const deletedLine =
    deletedFiles.length > 0
      ? `Deleted files (${deletedFiles.length}): ${deletedFiles.join(", ")}`
      : "Deleted files: none"

  const progressLine =
    progressLog.length > 0
      ? `Progress: ${progressLog.join(" | ")}`
      : "Progress: no progress events recorded"

  const buildLine = buildResult
    ? buildResult.success
      ? `Verification: passed (attempt ${buildResult.attempt}).`
      : `Verification: failed (attempt ${buildResult.attempt}) with ${buildResult.errors.length} error(s).`
    : "Verification: no build result was produced."

  const durationSeconds = Math.max(1, Math.round(durationMs / 1000))
  const durationLine = `Duration: ${durationSeconds}s`

  return [
    statusLine,
    changedLine,
    deletedLine,
    buildLine,
    durationLine,
    progressLine,
  ].join("\n")
}

export async function runAutonomousWorkflow({
  projectId,
  sessionId,
  userPrompt,
}: WorkflowInput): Promise<AutonomousWorkflowResult> {
  const startTime = Date.now()
  const runKey = buildWorkflowRunKey(projectId, sessionId)
  beginWorkflowStatus({ runKey, projectId, sessionId })

  const files = await getProjectFiles(projectId)
  const initialSnapshot = toSnapshot(files)

  const initialState: typeof AgentState.State = {
    userPrompt,
    vfsSnapshot: initialSnapshot,
    projectId,
    sessionId,
    liveRunKey: runKey,
    tasks: [],
    completedTasks: {},
    currentTaskId: null,
    buildResults: [],
    fixAttempts: 0,
    progressLog: [],
  }

  const retryLog: string[] = []

  let finalState: typeof AgentState.State
  try {
    finalState = await withExponentialBackoff(
      () => workflowGraph.invoke(initialState),
      {
        maxAttempts: 3,
        onRetry: (attempt, error, nextDelayMs) => {
          const message = error instanceof Error ? error.message : String(error)
          retryLog.push(
            `Workflow retry ${attempt}/3 after transient model error: ${message}. Retrying in ${nextDelayMs}ms.`
          )
        },
      }
    )
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    const durationMs = Date.now() - startTime
    const progressLog = [
      ...retryLog,
      `Workflow failed after retries: ${message}`,
    ]

    failWorkflowStatus({ runKey, error: message })

    return {
      success: false,
      changedFiles: [],
      deletedFiles: [],
      progressLog,
      durationMs,
      summary: buildSummary({
        changedFiles: [],
        deletedFiles: [],
        progressLog,
        success: false,
        durationMs,
        buildResult: {
          success: false,
          errors: [{ file: "workflow", message }],
          attempt: 0,
        },
      }),
      fixAttempts: 0,
      buildResult: {
        success: false,
        errors: [{ file: "workflow", message }],
        attempt: 0,
      },
    }
  }

  if (retryLog.length > 0) {
    finalState = {
      ...finalState,
      progressLog: [...retryLog, ...finalState.progressLog],
    }
  }

  const finalSnapshot = finalState.vfsSnapshot || initialSnapshot

  const changedEntries = Object.entries(finalSnapshot).filter(
    ([path, content]) => initialSnapshot[path] !== content
  )
  const changedFiles = changedEntries.map(([path]) => path)

  const deletedFiles = Object.keys(initialSnapshot).filter(
    (path) => !(path in finalSnapshot)
  )

  if (changedEntries.length > 0) {
    await upsertProjectFiles(projectId, Object.fromEntries(changedEntries))
  }

  if (deletedFiles.length > 0) {
    await Promise.all(
      deletedFiles.map((filePath) => deleteProjectFile(projectId, filePath))
    )
  }

  const buildResult = finalState.buildResults.length
    ? finalState.buildResults[finalState.buildResults.length - 1]
    : null

  const success = Boolean(buildResult?.success ?? true)
  const durationMs = Date.now() - startTime

  const summary = buildSummary({
    changedFiles,
    deletedFiles,
    progressLog: finalState.progressLog,
    success,
    durationMs,
    buildResult,
  })

  completeWorkflowStatus({
    runKey,
    summary,
    progressLog: finalState.progressLog,
  })

  return {
    success,
    changedFiles,
    deletedFiles,
    progressLog: finalState.progressLog,
    summary,
    durationMs,
    fixAttempts: finalState.fixAttempts,
    buildResult,
  }
}
