// lib/agent/nodes/pm-agent.ts
import { appConfig } from "@/config/app.config"
import { withExponentialBackoff } from "@/lib/agent/retry-utils"
import { getModel } from "@/lib/ai"
import { createAgentTasks, setAgentTaskDependencies } from "@/lib/db/queries"
import { generateObject } from "ai"
import { z } from "zod"
import { AgentState, TaskSchema } from "../state"

function summarizeRecentFailures(state: typeof AgentState.State): string {
  const latestBuild = state.buildResults[state.buildResults.length - 1]
  if (!latestBuild || latestBuild.success) {
    return "None"
  }

  const lines = latestBuild.errors.slice(0, 8).map((error) => {
    const location = error.line ? `${error.file}:${error.line}` : error.file
    return `- ${location} ${error.message}`
  })

  return lines.length > 0 ? lines.join("\n") : "None"
}

function computeExecutionLayers(
  tasks: Array<{ id: string; dependsOn: string[] }>
) {
  const taskById = new Map(tasks.map((task) => [task.id, task]))
  const layerById = new Map<string, number>()
  const visiting = new Set<string>()

  const getLayer = (taskId: string): number => {
    const cached = layerById.get(taskId)
    if (cached !== undefined) {
      return cached
    }

    const task = taskById.get(taskId)
    if (!task) {
      return 0
    }

    if (visiting.has(taskId)) {
      // Defensive fallback for malformed cyclic plans.
      return 0
    }

    visiting.add(taskId)
    const dependencyDepth = task.dependsOn.reduce((maxDepth, depId) => {
      return Math.max(maxDepth, getLayer(depId) + 1)
    }, 0)
    visiting.delete(taskId)

    layerById.set(taskId, dependencyDepth)
    return dependencyDepth
  }

  for (const task of tasks) {
    getLayer(task.id)
  }

  return layerById
}

export async function pmAgentNode(state: typeof AgentState.State) {
  const { userPrompt, vfsSnapshot, agentRunId } = state
  const availableFiles = Object.keys(vfsSnapshot).join(", ")
  const recentFailures = summarizeRecentFailures(state)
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

    Recent failures to avoid repeating:
    ${recentFailures}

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
  const executionLayers = computeExecutionLayers(object.tasks)

  if (agentRunId && object.tasks.length > 0) {
    const createdTasks = await createAgentTasks(
      object.tasks.map((task) => ({
        agentRunId,
        description: task.description,
        targetFile: task.fileToCreate,
        filesToRead: task.filesToRead,
        blockTemplate: task.blockTemplate,
        executionLayer: executionLayers.get(task.id) ?? 0,
      }))
    )

    object.tasks.forEach((task, index) => {
      const created = createdTasks[index]
      if (created?.id) {
        taskDbIds[task.id] = created.id
      }
    })

    const dependencyUpdates = object.tasks
      .map((task) => {
        const taskId = taskDbIds[task.id]
        if (!taskId) return null

        const dependsOnTaskIds = task.dependsOn
          .map((dependencyId) => taskDbIds[dependencyId])
          .filter((dependencyTaskId): dependencyTaskId is string =>
            Boolean(dependencyTaskId)
          )

        return {
          taskId,
          dependsOnTaskIds,
        }
      })
      .filter(
        (
          dependency
        ): dependency is { taskId: string; dependsOnTaskIds: string[] } =>
          Boolean(dependency)
      )

    await setAgentTaskDependencies(dependencyUpdates)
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
