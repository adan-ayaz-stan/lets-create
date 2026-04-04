// lib/agent/nodes/pm-agent.ts
import { appConfig } from "@/config/app.config"
import { withExponentialBackoff } from "@/lib/agent/retry-utils"
import { getModel } from "@/lib/ai"
import { createAgentTasks } from "@/lib/db/queries"
import { generateObject } from "ai"
import { z } from "zod"
import { AgentState, TaskSchema } from "../state"

export async function pmAgentNode(state: typeof AgentState.State) {
  const { userPrompt, vfsSnapshot, agentRunId } = state
  const availableFiles = Object.keys(vfsSnapshot).join(", ")
  const retryLog: string[] = []

  const { object } = await withExponentialBackoff(
    () =>
      generateObject({
        model: getModel(appConfig.ai.defaultModel),
        maxRetries: 0,
        system: `You are a Lead Software Architect. Break the user's request into atomic, bottom-up coding tasks.
    RULES:
    1. Bottom-Up: Create independent child components before parent components.
    2. Scoped Context: For each task, specify EXACTLY which existing files the coder needs to read in 'filesToRead'.
    3. Dependencies: Use 'dependsOn' to ensure parents wait for children.
    4. Task Descriptions: Write descriptions for non-technical watchers. Use present-tense action statements like "Building the hero section component", "Adding pricing table styles", "Connecting the contact form to the API".
    5. File Paths: Always use relative paths starting with src/ or components/ (no leading slash). Examples: "src/components/Hero.tsx", "lib/utils.ts".

    Workspace files: ${availableFiles || "Empty Project"}`,
        prompt: userPrompt,
        schema: z.object({
          tasks: z.array(
            TaskSchema.omit({ status: true, output: true }).extend({
              status: z.literal("pending"),
            })
          ),
        }),
      }),
    {
      maxAttempts: 3,
      onRetry: (attempt, error, nextDelayMs) => {
        const message = error instanceof Error ? error.message : String(error)
        retryLog.push(
          `PM retry ${attempt}/3 after model error: ${message}. Retrying in ${nextDelayMs}ms.`
        )
      },
    }
  )

  const taskDbIds: Record<string, string> = {}

  if (agentRunId && object.tasks.length > 0) {
    const createdTasks = await createAgentTasks(
      object.tasks.map((task, index) => ({
        agentRunId,
        description: task.description,
        targetFile: task.fileToCreate,
        filesToRead: task.filesToRead,
        // Graph task ids are not guaranteed UUID format, so store no direct db dependencies here.
        dependsOn: [],
        blockTemplate: task.blockTemplate,
        executionLayer: index,
      }))
    )

    object.tasks.forEach((task, index) => {
      const created = createdTasks[index]
      if (created?.id) {
        taskDbIds[task.id] = created.id
      }
    })
  }

  const progressMessages = [
    ...retryLog,
    `Planning phase complete. Created ${object.tasks.length} task(s) to execute.`,
    ...object.tasks.map(
      (task, idx) =>
        `Task ${idx + 1}/${object.tasks.length}: ${task.description} (${task.fileToCreate})`
    ),
  ]

  return {
    tasks: object.tasks,
    taskDbIds,
    progressLog: progressMessages,
  }
}
