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
      progressLog: ["All tasks have been dispatched and executed."],
    }
  }

  const completedCount = Object.values(completedTasks).filter(
    (t) => t.status === "done"
  ).length
  const totalCount = tasks.length
  const taskNumber = completedCount + 1

  return {
    currentTaskId: nextTask.id,
    progressLog: [
      `Dispatching task ${taskNumber}/${totalCount}: ${nextTask.description}`,
    ],
  }
}
