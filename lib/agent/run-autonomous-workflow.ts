// lib/agent/run-autonomous-workflow.ts
import {
  appendProgress,
  createAgentRun,
  createBuildResult,
  deleteProjectFile,
  getProjectFiles,
  updateAgentRunStatus,
  upsertProjectFiles,
} from "@/lib/db/queries"
import { workflowGraph } from "./graph"
import { withExponentialBackoff } from "./retry-utils"
import { AgentState } from "./state"

type WorkflowInput = {
  projectId: string
  sessionId: string
  userId: string
  userPrompt: string
}

type WorkflowInputWithRunId = WorkflowInput & {
  runId: string
}

export type CreateWorkflowRunResult = {
  runId: string
}

export async function createWorkflowRun({
  projectId,
  sessionId,
  userId,
  userPrompt,
}: WorkflowInput): Promise<CreateWorkflowRunResult> {
  const agentRun = await createAgentRun({
    projectId,
    chatSessionId: sessionId,
    userId,
    userPrompt,
  })

  return { runId: agentRun.id }
}

export type AutonomousWorkflowResult = {
  runId: string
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

export async function runAutonomousWorkflow({
  projectId,
  sessionId,
  userId,
  userPrompt,
  runId,
}: WorkflowInputWithRunId): Promise<AutonomousWorkflowResult> {
  const startTime = Date.now()
  try {
    await updateAgentRunStatus(runId, "planning")
    await appendProgress({
      agentRunId: runId,
      node: "workflow",
      level: "info",
      message: "Workflow started.",
      metadata: { projectId, sessionId, userId },
    })

    const files = await getProjectFiles(projectId)
    const initialSnapshot = toSnapshot(files)

    const initialState: typeof AgentState.State = {
      userPrompt,
      vfsSnapshot: initialSnapshot,
      projectId,
      sessionId,
      agentRunId: runId,
      liveRunKey: null,
      taskDbIds: {},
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
            const message =
              error instanceof Error ? error.message : String(error)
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

      await updateAgentRunStatus(runId, "failed", {
        errorSummary: message,
        fixAttempts: 0,
      })

      await appendProgress({
        agentRunId: runId,
        node: "workflow",
        level: "error",
        message: `Workflow failed after retries: ${message}`,
        metadata: { durationMs },
      })

      return {
        runId: runId,
        success: false,
        changedFiles: [],
        deletedFiles: [],
        progressLog,
        durationMs,
        summary: message,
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
    const summary = success
      ? "Workflow completed successfully."
      : `Workflow completed with ${buildResult?.errors.length ?? 0} verification issue(s).`

    await createBuildResult({
      agentRunId: runId,
      attempt: buildResult?.attempt ?? finalState.fixAttempts + 1,
      checkType: "build",
      success,
      rawOutput: success
        ? "Verification passed."
        : `Verification failed with ${buildResult?.errors.length ?? 0} issue(s).`,
      errors: buildResult?.errors || [],
    })

    await updateAgentRunStatus(runId, success ? "completed" : "failed", {
      errorSummary: success ? undefined : summary,
      fixAttempts: finalState.fixAttempts,
    })

    await appendProgress({
      agentRunId: runId,
      node: "workflow",
      level: success ? "success" : "warning",
      message: summary,
      metadata: {
        durationMs,
        changedFiles,
        deletedFiles,
      },
    })

    return {
      runId: runId,
      success,
      changedFiles,
      deletedFiles,
      progressLog: finalState.progressLog,
      summary,
      durationMs,
      fixAttempts: finalState.fixAttempts,
      buildResult,
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    const durationMs = Date.now() - startTime
    const crashNotes: string[] = []

    try {
      await updateAgentRunStatus(runId, "failed", {
        errorSummary: message,
      })
    } catch (statusError) {
      const statusErrorMessage =
        statusError instanceof Error ? statusError.message : String(statusError)
      crashNotes.push(
        `Secondary failure while updating run status: ${statusErrorMessage}`
      )
      console.error(
        "Failed to update agent run status after crash",
        statusError
      )
    }

    try {
      await appendProgress({
        agentRunId: runId,
        node: "workflow",
        level: "error",
        message: `Workflow crashed: ${message}`,
        metadata: { durationMs },
      })
    } catch (progressError) {
      const progressErrorMessage =
        progressError instanceof Error
          ? progressError.message
          : String(progressError)
      crashNotes.push(
        `Secondary failure while appending crash progress: ${progressErrorMessage}`
      )
      console.error("Failed to append crash progress event", progressError)
    }

    return {
      runId,
      success: false,
      changedFiles: [],
      deletedFiles: [],
      progressLog: [`Workflow crashed: ${message}`, ...crashNotes],
      summary: message,
      durationMs,
      fixAttempts: 0,
      buildResult: {
        success: false,
        errors: [{ file: "workflow", message }],
        attempt: 0,
      },
    }
  }
}
