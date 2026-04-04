// app/api/chat/route.ts
import { appConfig } from "@/config/app.config"
import { runAutonomousWorkflow } from "@/lib/agent/run-autonomous-workflow"
import { getModel } from "@/lib/ai"
import {
  addMessage,
  getProject,
  getUserDailyMessageCount,
} from "@/lib/db/queries"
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
  const { messages, projectId, sessionId } = body
  const executionMode = body.executionMode ?? "autonomous"
  const model = body.config?.modelName || body.model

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

  // 1. Map Frontend UIMessage[] to Backend ModelMessage[]
  const coreMessages = await convertToModelMessages(messages)

  // 2. Safely Extract the last message for the Database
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

  const latestUserPrompt =
    lastMessage &&
    lastMessage.role === "user" &&
    Array.isArray(lastMessage.parts)
      ? lastMessage.parts
          .filter((part: any) => part.type === "text")
          .map((part: any) => part.text || "")
          .join("\n")
          .trim()
      : ""

  const runAutonomousWorkflowTool = tool({
    description:
      "Run the PM -> Dispatcher -> Coder -> Verifier LangGraph workflow on the project files, persist the resulting files, and return a structured execution summary.",
    inputSchema: z.object({
      prompt: z
        .string()
        .describe("The user's coding request to execute autonomously"),
    }),
    execute: async ({ prompt }) => {
      if (executionMode !== "autonomous") {
        return {
          success: false,
          changedFiles: [],
          deletedFiles: [],
          progressLog: ["Autonomous mode is disabled for this request."],
          summary: "Autonomous mode disabled.",
          fixAttempts: 0,
          buildResult: null,
          syncToken: `${Date.now()}`,
        }
      }

      const workflowPrompt = prompt?.trim() || latestUserPrompt
      if (!workflowPrompt) {
        return {
          success: false,
          changedFiles: [],
          deletedFiles: [],
          progressLog: ["No user prompt available for autonomous workflow."],
          summary: "Autonomous workflow skipped: missing prompt.",
          fixAttempts: 0,
          buildResult: null,
          syncToken: `${Date.now()}`,
        }
      }

      let runResult
      try {
        runResult = await runAutonomousWorkflow({
          projectId,
          sessionId,
          userId,
          userPrompt: workflowPrompt,
        })
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        return {
          success: false,
          changedFiles: [],
          deletedFiles: [],
          progressLog: [
            `Autonomous workflow failed due to provider/network issue: ${message}`,
          ],
          summary:
            "Autonomous workflow could not complete due to a transient provider/network issue.",
          fixAttempts: 0,
          buildResult: {
            success: false,
            errors: [{ file: "workflow", message }],
            attempt: 0,
          },
          syncToken: `${Date.now()}`,
        }
      }

      return {
        ...runResult,
        syncToken: `${Date.now()}`,
      }
    },
  })

  const toolSystemHeader =
    executionMode === "autonomous"
      ? "Execution mode is autonomous. You MUST call runAutonomousWorkflow first and base your response on its output."
      : "Execution mode is not autonomous. Explain that coding changes require autonomous mode so the LangGraph workflow can apply file operations safely."

  const orchestratorSystemPrompt = [
    "You are the primary AI chat assistant for a web development IDE.",
    "Your job is to understand the user's request, discuss architecture when needed, and trigger the runAutonomousWorkflow tool to perform file changes.",
    "If the user asks for new features, bug fixes, refactors, or code edits, use runAutonomousWorkflow instead of manually outputting implementation code.",
    "When execution mode is not autonomous, do not claim to have changed files; explain that autonomous mode is required.",
    "After tool execution, summarize outcomes clearly, including changed files and any errors.",
  ].join("\n")

  const sharedStreamConfig = {
    model: getModel(model),
    maxRetries: 3,
    system: `${toolSystemHeader}\n\n${orchestratorSystemPrompt}`,
    messages: coreMessages,
    temperature: appConfig.ai.defaultTemperature,
    async onFinish({
      text,
      toolCalls,
      toolResults,
    }: {
      text: string
      toolCalls?: unknown[]
      toolResults?: unknown[]
    }) {
      await addMessage(
        projectId,
        sessionId,
        "assistant",
        text,
        toolCalls && toolCalls.length > 0 ? toolCalls : undefined,
        toolResults && toolResults.length > 0 ? toolResults : undefined
      )
    },
  }

  // 3. Pass the mapped coreMessages to streamText
  const result = streamText({
    ...sharedStreamConfig,
    tools: { runAutonomousWorkflow: runAutonomousWorkflowTool },
    toolChoice: "auto",
  })

  return result.toUIMessageStreamResponse()
}
