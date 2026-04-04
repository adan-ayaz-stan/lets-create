// app/api/chat/route.ts
import { after } from "next/server"
import { appConfig } from "@/config/app.config"
import {
  createWorkflowRun,
  runAutonomousWorkflow,
} from "@/lib/agent/run-autonomous-workflow"
import { getModel } from "@/lib/ai"
import {
  addMessage,
  getProject,
  getUserDailyMessageCount,
} from "@/lib/db/queries"
import { ORCHESTRATOR_SYSTEM_PROMPT } from "@/lib/prompts"
import { createClient } from "@/lib/server"
import { convertToModelMessages, streamText, tool } from "ai"
import { z } from "zod"

export async function POST(req: Request) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return new Response("Unauthorized", { status: 401 })
  const userId = user.id

  const body = await req.json()
  const { messages, projectId, sessionId, model: requestedModel } = body

  if (!projectId || !sessionId || !messages) {
    return new Response("Missing required fields", { status: 400 })
  }

  const project = await getProject(projectId)
  if (!project || project.user_id !== userId) {
    return new Response("Forbidden", { status: 403 })
  }

  // Enforce daily message limit
  const dailyMessageCount = await getUserDailyMessageCount(userId)
  if (dailyMessageCount >= appConfig.ai.userDailyMessageLimit) {
    return new Response(
      `You have reached your daily limit of ${appConfig.ai.userDailyMessageLimit} messages. Please try again later.`,
      { status: 429 }
    )
  }

  // Map Frontend UIMessage[] to Backend ModelMessage[]
  const coreMessages = await convertToModelMessages(messages)

  // Record the user message in the database (only once, here)
  const lastMessage = messages[messages.length - 1]
  if (
    lastMessage &&
    lastMessage.role === "user" &&
    Array.isArray(lastMessage.parts)
  ) {
    const textContent = lastMessage.parts
      .filter((part: any) => part.type === "text")
      .map((part: any) => part.text || "")
      .join("\n")

    if (textContent.trim()) {
      await addMessage(projectId, sessionId, "user", textContent)
    }
  }

  // Create the startWorkflow tool
  const startWorkflowTool = tool({
    description:
      "Start the autonomous LangGraph workflow (PM -> Dispatcher -> Coder -> Verifier) to write, edit, or refactor code in the workspace. Returns immediately with a runId.",
    inputSchema: z.object({
      prompt: z
        .string()
        .describe("The user's coding request to execute autonomously"),
    }),
    execute: async ({ prompt }) => {
      try {
        // Step 1: Create the agent run record and get runId
        const { runId } = await createWorkflowRun({
          projectId,
          sessionId,
          userId,
          userPrompt: prompt,
        })

        // Step 2: Fire the workflow without awaiting (fire-and-forget)
        after(() => {
          runAutonomousWorkflow({
            projectId,
            sessionId,
            userId,
            userPrompt: prompt,
            runId,
          }).catch((error) => {
            console.error(`[Workflow ${runId}] Unhandled error:`, error)
          })
        });

        // Step 3: Return immediately to the chat
        return {
          runId,
          status: "started",
          message:
            "Workflow initiated. You can monitor progress in real-time below.",
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        return {
          success: false,
          error: message,
          message: `Failed to start workflow: ${message}`,
        }
      }
    },
  })

  // Stream the response
  const result = streamText({
    model: getModel(requestedModel || appConfig.ai.defaultModel),
    system: ORCHESTRATOR_SYSTEM_PROMPT,
    messages: coreMessages,
    temperature: appConfig.ai.defaultTemperature,
    tools: { startWorkflow: startWorkflowTool },
    maxRetries: 3,
    toolChoice: "auto",
    async onFinish({
      text,
      toolCalls,
      toolResults,
    }: {
      text: string
      toolCalls?: unknown[]
      toolResults?: unknown[]
    }) {
      // Record the assistant's response
      await addMessage(
        projectId,
        sessionId,
        "assistant",
        text,
        toolCalls && toolCalls.length > 0 ? toolCalls : undefined,
        toolResults && toolResults.length > 0 ? toolResults : undefined
      )
    },
  })

  return result.toUIMessageStreamResponse()
}
