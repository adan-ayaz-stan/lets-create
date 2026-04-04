// lib/agent/graph.ts
import {
  appendProgress,
  updateAgentRunStatus,
  updateAgentTaskStatus,
} from "@/lib/db/queries"
import { END, START, StateGraph } from "@langchain/langgraph"
import { coderAgentNode } from "./nodes/coder-agent"
import { dispatcherNode } from "./nodes/dispatcher"
import { importResolverNode } from "./nodes/import-resolver"
import { pmAgentNode } from "./nodes/pm-agent"
import { verifierNode } from "./nodes/verifier"
import { isRetryableModelError } from "./retry-utils"
import { AgentState } from "./state"

type AgentStateType = typeof AgentState.State
type NodeUpdate = Partial<AgentStateType> & Record<string, unknown>

type TaskView = {
  id: string
  description: string
  status: "pending" | "in_progress" | "done" | "failed"
}

function buildTaskView(state: AgentStateType, update: NodeUpdate) {
  const tasks = update.tasks ?? state.tasks
  const completedTasks = {
    ...state.completedTasks,
    ...(update.completedTasks || {}),
  }
  const currentTaskId =
    update.currentTaskId === undefined
      ? state.currentTaskId
      : update.currentTaskId

  const taskView: TaskView[] = tasks.map((task) => {
    const completed = completedTasks[task.id]
    const status = completed?.status
      ? completed.status
      : currentTaskId === task.id
        ? "in_progress"
        : task.status

    return {
      id: task.id,
      description: task.description,
      status,
    }
  })

  const activeTask = taskView.find((task) => task.id === currentTaskId)

  return {
    currentTaskId,
    currentTaskDescription: activeTask?.description || null,
    tasks: taskView,
  }
}

function withLiveStatus(
  nodeName: string,
  node: (state: AgentStateType) => Promise<NodeUpdate>
) {
  return async (state: AgentStateType) => {
    let update: NodeUpdate
    try {
      update = await node(state)
    } catch (error) {
      if (state.agentRunId) {
        try {
          await updateAgentRunStatus(state.agentRunId, "failed")
        } catch (statusError) {
          console.error("Failed to update run status after node error", {
            nodeName,
            statusError,
          })
        }
      }

      throw error
    }

    const taskView = buildTaskView(state, update)

    const mergedTaskDbIds = {
      ...state.taskDbIds,
      ...((update.taskDbIds as Record<string, string> | undefined) || {}),
    }

    if (state.agentRunId) {
      const runStatusByNode: Record<
        string,
        "planning" | "executing" | "verifying" | "fixing"
      > = {
        pmAgent: "planning",
        dispatcher: "executing",
        coderAgent: "executing",
        verifier: "verifying",
        importResolver: "fixing",
      }

      const nextRunStatus = runStatusByNode[nodeName]
      if (nextRunStatus) {
        await updateAgentRunStatus(state.agentRunId, nextRunStatus)
      }

      const previousTasksById = Object.fromEntries(
        state.tasks.map((task) => [task.id, task])
      )
      const nextTasks =
        (update.tasks as AgentStateType["tasks"] | undefined) || state.tasks

      for (const nextTask of nextTasks) {
        const previousTask = previousTasksById[nextTask.id]
        const dbTaskId = mergedTaskDbIds[nextTask.id]
        if (!dbTaskId || !previousTask) continue
        if (previousTask.status === nextTask.status) continue

        await updateAgentTaskStatus(dbTaskId, nextTask.status, {
          outputSummary:
            nextTask.status === "done" ? nextTask.output : undefined,
          errorDetail:
            nextTask.status === "failed" ? nextTask.output : undefined,
        })
      }

      if (taskView.currentTaskId) {
        const currentDbTaskId = mergedTaskDbIds[taskView.currentTaskId]
        const nextTaskById = Object.fromEntries(
          nextTasks.map((task) => [task.id, task])
        )
        const currentGraphTask = nextTaskById[taskView.currentTaskId]
        const shouldMarkInProgress =
          currentGraphTask &&
          (currentGraphTask.status === "pending" ||
            currentGraphTask.status === "in_progress")

        if (currentDbTaskId && shouldMarkInProgress) {
          await updateAgentTaskStatus(currentDbTaskId, "in_progress")
        }
      }

      const progressMessages =
        (update.progressLog as string[] | undefined) &&
        Array.isArray(update.progressLog)
          ? update.progressLog
          : []

      const currentTaskIndex = taskView.currentTaskId
        ? taskView.tasks.findIndex((task) => task.id === taskView.currentTaskId)
        : -1
      const currentTaskPosition =
        currentTaskIndex >= 0 ? currentTaskIndex + 1 : null

      const decorateMessage = (message: string) => {
        if (!taskView.currentTaskDescription || !currentTaskPosition) {
          return message
        }

        return `${message} (task ${currentTaskPosition}/${taskView.tasks.length}: ${taskView.currentTaskDescription})`
      }

      await Promise.all(
        progressMessages.map((message) =>
          appendProgress({
            agentRunId: state.agentRunId,
            node: nodeName,
            level: "info",
            message: decorateMessage(message),
            metadata: {
              currentTaskId: taskView.currentTaskId,
              currentTaskDescription: taskView.currentTaskDescription,
              taskCount: taskView.tasks.length,
              taskDoneCount: taskView.tasks.filter(
                (task) => task.status === "done"
              ).length,
            },
          })
        )
      )
    }

    return {
      ...update,
      taskDbIds: mergedTaskDbIds,
    }
  }
}

const shouldContinueCoding = (state: typeof AgentState.State) => {
  return state.currentTaskId ? "coderAgent" : "verifier"
}

const verifyRouting = (state: typeof AgentState.State) => {
  const lastResult = state.buildResults[state.buildResults.length - 1]
  const latestAttempt = Math.max(state.fixAttempts, lastResult?.attempt ?? 0)

  const hasUnresolvedImportErrors = Boolean(
    lastResult?.errors?.some((error) => error.code === "unresolved-import")
  )

  // Terminate if verification passed, there is no result yet, OR the retry
  // budget has been exhausted.
  if (!lastResult || lastResult.success || latestAttempt >= 3) {
    return END
  }

  if (hasUnresolvedImportErrors) {
    return "importResolver"
  }

  return "pmAgent"
}

export const workflowGraph = new StateGraph(AgentState)
  .addNode("pmAgent", withLiveStatus("pmAgent", pmAgentNode), {
    retryPolicy: {
      maxAttempts: 3,
      retryOn: isRetryableModelError,
    },
  })
  .addNode("dispatcher", withLiveStatus("dispatcher", dispatcherNode))
  .addNode("coderAgent", withLiveStatus("coderAgent", coderAgentNode))
  .addNode("verifier", withLiveStatus("verifier", verifierNode))
  .addNode(
    "importResolver",
    withLiveStatus("importResolver", importResolverNode)
  )
  .addEdge(START, "pmAgent")
  .addEdge("pmAgent", "dispatcher")
  .addConditionalEdges("dispatcher", shouldContinueCoding, {
    coderAgent: "coderAgent",
    verifier: "verifier",
  })
  .addEdge("coderAgent", "dispatcher")
  .addEdge("importResolver", "verifier")
  .addConditionalEdges("verifier", verifyRouting, {
    pmAgent: "pmAgent",
    importResolver: "importResolver",
    [END]: END,
  })
  .compile()
