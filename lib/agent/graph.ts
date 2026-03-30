import { END, START, StateGraph } from "@langchain/langgraph"
import { coderAgentNode } from "./nodes/coder-agent"
import { dispatcherNode } from "./nodes/dispatcher"
import { pmAgentNode } from "./nodes/pm-agent"
import { verifierNode } from "./nodes/verifier"
import { isRetryableModelError } from "./retry-utils"
import { AgentState } from "./state"

const shouldContinueCoding = (state: typeof AgentState.State) => {
  return state.currentTaskId ? "coderAgent" : "verifier"
}

const verifyRouting = (state: typeof AgentState.State) => {
  const lastResult = state.buildResults[state.buildResults.length - 1]

  if (!lastResult || lastResult.success || state.fixAttempts >= 3) {
    return END
  }

  return "pmAgent"
}

export const workflowGraph = new StateGraph(AgentState)
  .addNode("pmAgent", pmAgentNode, {
    retryPolicy: {
      maxAttempts: 3,
      retryOn: isRetryableModelError,
    },
  })
  .addNode("dispatcher", dispatcherNode)
  .addNode("coderAgent", coderAgentNode)
  .addNode("verifier", verifierNode)
  .addEdge(START, "pmAgent")
  .addEdge("pmAgent", "dispatcher")
  .addConditionalEdges("dispatcher", shouldContinueCoding, {
    coderAgent: "coderAgent",
    verifier: "verifier",
  })
  .addEdge("coderAgent", "dispatcher")
  .addConditionalEdges("verifier", verifyRouting, {
    pmAgent: "pmAgent",
    [END]: END,
  })
  .compile()
