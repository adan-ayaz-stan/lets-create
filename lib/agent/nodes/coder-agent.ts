// lib/agent/nodes/coder-agent.ts
import { appConfig } from "@/config/app.config"
import { normalizeAndValidateVfsPath } from "@/lib/agent/path-safety"
import { withExponentialBackoff } from "@/lib/agent/retry-utils"
import { getModel } from "@/lib/ai"
import { applyAIPatch } from "@/lib/patch-utils"
import { CODER_AGENT_PROMPT } from "@/lib/prompts"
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
          system: `${CODER_AGENT_PROMPT}

Execute the following task:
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
                const safePath = normalizeAndValidateVfsPath(path)
                nextSnapshot[safePath] = content
                toolActions.push(`createFile:${safePath}`)
                return { success: true, path: safePath }
              },
            }),
            patchFile: tool({
              description: "Patch a file using a strict unified diff",
              inputSchema: z.object({
                path: z.string(),
                unidiffPatch: z.string(),
              }),
              execute: async ({ path, unidiffPatch }) => {
                const safePath = normalizeAndValidateVfsPath(path)
                const originalContent = nextSnapshot[safePath]
                if (typeof originalContent !== "string") {
                  throw new Error(`Cannot patch missing file: ${safePath}`)
                }

                const patchedContent = applyAIPatch(
                  originalContent,
                  unidiffPatch
                )
                nextSnapshot[safePath] = patchedContent
                toolActions.push(`patchFile:${safePath}`)

                return { success: true, path: safePath }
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

    const doneTask = {
      ...task,
      status: "done" as const,
      output: text,
    }

    return {
      vfsSnapshot: nextSnapshot,
      completedTasks: {
        [task.id]: doneTask,
      },
      tasks: tasks.map((candidate) =>
        candidate.id === task.id ? doneTask : candidate
      ),
      progressLog: [
        ...retryLog,
        `Writing ${task.fileToCreate}...`,
        `Finished ${task.fileToCreate}`,
        ...(toolActions.length > 0
          ? [
              `Made ${toolActions.filter((a) => a.startsWith("createFile")).length} file creation(s) and ${toolActions.filter((a) => a.startsWith("patchFile")).length} modification(s)`,
            ]
          : []),
      ],
    }
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : "Unknown coder execution error"

    const failedTask = {
      ...task,
      status: "failed" as const,
      output: errorMessage,
    }

    return {
      completedTasks: {
        [task.id]: failedTask,
      },
      tasks: tasks.map((candidate) =>
        candidate.id === task.id ? failedTask : candidate
      ),
      progressLog: [
        `Failed to write ${task.fileToCreate}`,
        `Error: ${errorMessage}`,
      ],
    }
  }
}
