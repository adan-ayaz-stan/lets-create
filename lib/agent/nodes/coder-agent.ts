import { appConfig } from "@/config/app.config"
import { withExponentialBackoff } from "@/lib/agent/retry-utils"
import { getModel } from "@/lib/ai"
import { applyAIPatch } from "@/lib/patch-utils"
import { generateText, tool } from "ai"
import { z } from "zod"
import { AgentState } from "../state"

export async function coderAgentNode(state: typeof AgentState.State) {
  const { tasks, currentTaskId, vfsSnapshot } = state
  const task = tasks.find((candidate) => candidate.id === currentTaskId)

  if (!task) {
    return {
      progressLog: ["Coder Agent skipped: no active task."],
    }
  }

  const scopedContext = task.filesToRead
    .map(
      (path) => `--- ${path} ---\n${vfsSnapshot[path] || "// File not found"}`
    )
    .join("\n\n")

  const nextSnapshot: Record<string, string> = { ...vfsSnapshot }
  const toolActions: string[] = []
  const retryLog: string[] = []

  try {
    const { text } = await withExponentialBackoff(
      () =>
        generateText({
          model: getModel(appConfig.ai.defaultModel),
          maxRetries: 0,
          system: `You are an elite Frontend Engineer. Execute the following task:
TASK: ${task.description}
TARGET FILE: ${task.fileToCreate}

Relevant Context:
${scopedContext}

Use tools to create or patch files. Output a brief summary of changes.`,
          prompt: "Execute the task.",
          tools: {
            createFile: tool({
              description: "Create a file in the VFS snapshot",
              inputSchema: z.object({
                path: z.string(),
                content: z.string(),
              }),
              execute: async ({ path, content }) => {
                nextSnapshot[path] = content
                toolActions.push(`createFile:${path}`)
                return { success: true, path }
              },
            }),
            patchFile: tool({
              description: "Patch a file using a strict unified diff",
              inputSchema: z.object({
                path: z.string(),
                unidiffPatch: z.string(),
              }),
              execute: async ({ path, unidiffPatch }) => {
                const originalContent = nextSnapshot[path]
                if (typeof originalContent !== "string") {
                  throw new Error(`Cannot patch missing file: ${path}`)
                }

                const patchedContent = applyAIPatch(
                  originalContent,
                  unidiffPatch
                )
                nextSnapshot[path] = patchedContent
                toolActions.push(`patchFile:${path}`)

                return { success: true, path }
              },
            }),
          },
        }),
      {
        maxAttempts: 3,
        onRetry: (attempt, error, nextDelayMs) => {
          const message = error instanceof Error ? error.message : String(error)
          retryLog.push(
            `Coder retry ${attempt}/3 after model error: ${message}. Retrying in ${nextDelayMs}ms.`
          )
        },
      }
    )

    return {
      vfsSnapshot: nextSnapshot,
      completedTasks: {
        [task.id]: {
          ...task,
          status: "done",
          output: text,
        },
      },
      tasks: tasks.map((candidate) =>
        candidate.id === task.id
          ? {
              ...candidate,
              status: "done",
              output: text,
            }
          : candidate
      ),
      progressLog: [
        ...retryLog,
        `Completed task: ${task.description}`,
        ...(toolActions.length > 0
          ? [`Coder tool actions: ${toolActions.join(", ")}`]
          : ["Coder completed with no file tool actions."]),
      ],
    }
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : "Unknown coder execution error"

    return {
      completedTasks: {
        [task.id]: {
          ...task,
          status: "failed",
          output: errorMessage,
        },
      },
      tasks: tasks.map((candidate) =>
        candidate.id === task.id
          ? {
              ...candidate,
              status: "failed",
              output: errorMessage,
            }
          : candidate
      ),
      progressLog: [
        `Task failed: ${task.description}`,
        `Coder error: ${errorMessage}`,
      ],
    }
  }
}
