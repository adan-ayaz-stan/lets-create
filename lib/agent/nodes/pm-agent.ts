import { appConfig } from "@/config/app.config"
import { getModel } from "@/lib/ai"
import { generateObject } from "ai"
import { z } from "zod"
import { AgentState, TaskSchema } from "../state"

export async function pmAgentNode(state: typeof AgentState.State) {
  const { userPrompt, vfsSnapshot } = state
  const availableFiles = Object.keys(vfsSnapshot).join(", ")

  const { object } = await generateObject({
    model: getModel(appConfig.ai.defaultModel),
    system: `You are a Lead Software Architect. Break the user's request into atomic, bottom-up coding tasks.
    RULES:
    1. Bottom-Up: Create independent child components before parent components.
    2. Scoped Context: For each task, specify EXACTLY which existing files the coder needs to read in 'filesToRead'.
    3. Dependencies: Use 'dependsOn' to ensure parents wait for children.

    Workspace files: ${availableFiles || "Empty Project"}`,
    prompt: userPrompt,
    schema: z.object({
      tasks: z.array(
        TaskSchema.omit({ status: true, output: true }).extend({
          status: z.literal("pending"),
        })
      ),
    }),
  })

  return {
    tasks: object.tasks,
    progressLog: ["PM Agent created task plan."],
  }
}
