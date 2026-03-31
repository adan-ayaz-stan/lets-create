// lib/agent/nodes/dispatcher.ts
import { AgentState } from "../state"

export async function dispatcherNode(state: typeof AgentState.State) {
  const { tasks, completedTasks } = state

  const nextTask = tasks.find(
    (task) =>
      task.status === "pending" &&
      task.dependsOn.every((depId) => completedTasks[depId]?.status === "done")
  )

  if (!nextTask) {
    return {
      currentTaskId: null,
      progressLog: ["All tasks dispatched."],
    }
  }

  return {
    currentTaskId: nextTask.id,
    progressLog: [`Dispatching task: ${nextTask.description}`],
  }
}
