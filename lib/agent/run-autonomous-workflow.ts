import {
  deleteProjectFile,
  getProjectFiles,
  upsertProjectFiles,
} from "@/lib/db/queries"
import { workflowGraph } from "./graph"
import { withExponentialBackoff } from "./retry-utils"
import { AgentState } from "./state"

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
  fixAttempts: number
  buildResult: {
    success: boolean
    errors: Array<{ file: string; line?: number; message: string }>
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
  buildResult: AutonomousWorkflowResult["buildResult"]
}) {
  const { changedFiles, deletedFiles, progressLog, success, buildResult } = args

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

  return [statusLine, changedLine, deletedLine, buildLine, progressLine].join(
    "\n"
  )
}

export async function runAutonomousWorkflow({
  projectId,
  sessionId,
  userPrompt,
}: WorkflowInput): Promise<AutonomousWorkflowResult> {
  const files = await getProjectFiles(projectId)
  const initialSnapshot = toSnapshot(files)

  const initialState: typeof AgentState.State = {
    userPrompt,
    vfsSnapshot: initialSnapshot,
    projectId,
    sessionId,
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
    const progressLog = [
      ...retryLog,
      `Workflow failed after retries: ${message}`,
    ]

    return {
      success: false,
      changedFiles: [],
      deletedFiles: [],
      progressLog,
      summary: buildSummary({
        changedFiles: [],
        deletedFiles: [],
        progressLog,
        success: false,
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

  const summary = buildSummary({
    changedFiles,
    deletedFiles,
    progressLog: finalState.progressLog,
    success,
    buildResult,
  })

  return {
    success,
    changedFiles,
    deletedFiles,
    progressLog: finalState.progressLog,
    summary,
    fixAttempts: finalState.fixAttempts,
    buildResult,
  }
}
