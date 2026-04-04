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

  const doneCount = Object.values(completedTasks).filter(
    (t) => t.status === "done"
  ).length
  const totalCount = tasks.length
  // taskNumber is the 1-based position of the *next* task to execute.
  // We clamp to totalCount to ensure it never exceeds the reported total.
  const taskNumber = Math.min(doneCount + 1, totalCount)

  return {
    currentTaskId: nextTask.id,
    progressLog: [
      `Dispatching task ${taskNumber}/${totalCount}: ${nextTask.description}`,
    ],
  }
}
