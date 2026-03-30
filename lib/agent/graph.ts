import { END, START, StateGraph } from "@langchain/langgraph"
import { coderAgentNode } from "./nodes/coder-agent"
import { dispatcherNode } from "./nodes/dispatcher"
import { importResolverNode } from "./nodes/import-resolver"
import { pmAgentNode } from "./nodes/pm-agent"
import { verifierNode } from "./nodes/verifier"
import { isRetryableModelError } from "./retry-utils"
import { AgentState } from "./state"
import { updateWorkflowNodeStatus } from "./workflow-status"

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
    const update = await node(state)
    const taskView = buildTaskView(state, update)

    updateWorkflowNodeStatus(state.liveRunKey, {
      nodeName,
      currentTaskId: taskView.currentTaskId,
      currentTaskDescription: taskView.currentTaskDescription,
      tasks: taskView.tasks,
      progressLog: update.progressLog || [],
    })

    return update
  }
}

const shouldContinueCoding = (state: typeof AgentState.State) => {
  return state.currentTaskId ? "coderAgent" : "verifier"
}

const verifyRouting = (state: typeof AgentState.State) => {
  const lastResult = state.buildResults[state.buildResults.length - 1]

  const hasUnresolvedImportErrors = Boolean(
    lastResult?.errors?.some((error) => error.code === "unresolved-import")
  )

  if (!lastResult || lastResult.success || state.fixAttempts >= 3) {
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
