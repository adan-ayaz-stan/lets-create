"use client"

import { useIDEStore } from "@/store/useIDEStore"
import { UIMessage, useChat } from "@ai-sdk/react"
import {
  AssistantRuntimeProvider,
  ComposerPrimitive,
  ThreadPrimitive,
} from "@assistant-ui/react"
import { useAISDKRuntime } from "@assistant-ui/react-ai-sdk"
import {
  Loading03Icon,
  MagicWand01Icon,
  SentIcon,
  SourceCodeIcon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { DefaultChatTransport } from "ai"
import { motion } from "motion/react"
import { useRouter, useSearchParams } from "next/navigation"
import { useEffect, useRef } from "react"
import { toast } from "sonner"

import { ModelSelector } from "@/components/model-selector"
import { appConfig } from "@/config/app.config"
import AssistantMessage from "../chat-panel/AssistantMessage"
import UserMessage from "../chat-panel/UserMessage"

interface ChatPanelProps {
  projectId: string
  sessionId: string
  initialMessages: UIMessage[]
  model?: string
  autoSubmit?: boolean
}

const RESTART_REQUIRED_FILE_PATTERN =
  /(^|\/)(vite\.config\.(js|ts|mjs|cjs)|tailwind\.config\.(js|ts|mjs|cjs)|postcss\.config\.(js|ts|mjs|cjs)|package\.json)$/

function getAssistantText(parts: unknown[]): string {
  return parts
    .filter(
      (part): part is { type: string; text?: string } =>
        typeof part === "object" &&
        part !== null &&
        "type" in part &&
        (part as { type?: unknown }).type === "text"
    )
    .map((part) => part.text || "")
    .join(" ")
    .trim()
}

function looksLikeCompletionMessage(text: string): boolean {
  if (!text) return false

  const normalized = text.toLowerCase()

  return /(\[done\]|\bdone\b|\bcompleted\b|\bcomplete\b|\bfinished\b|\ball set\b|\bstop here\b|\btask complete\b)/.test(
    normalized
  )
}

export default function ChatPanel({
  projectId,
  sessionId,
  initialMessages,
  model,
  autoSubmit,
}: ChatPanelProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const bootStatus = useIDEStore((state) => state.bootStatus)
  const terminalOutput = useIDEStore((state) => state.terminalOutput)
  const autoFixEnabled = useIDEStore((state) => state.autoFixEnabled)
  const setAutoFixEnabled = useIDEStore((state) => state.setAutoFixEnabled)
  const setIsAIGenerating = useIDEStore((state) => state.setIsAIGenerating)

  const modelOptions = appConfig.ai.availableModels.map((modelId) => ({
    id: modelId,
    name: appConfig.ai.modelDisplayNames[modelId] ?? modelId,
  }))
  const defaultModel = appConfig.ai.defaultModel
  const selectedModel = modelOptions.some((m) => m.id === model)
    ? model
    : defaultModel

  const hasAutoSubmitted = useRef(false)
  const lastScannedLength = useRef(0)
  const lastAutoSubmitSignature = useRef<string | null>(null)
  const lastAutonomousSyncToken = useRef<string | null>(null)

  const chat = useChat({
    id: sessionId,
    messages: initialMessages,
    transport: new DefaultChatTransport({
      api: "/api/chat",
      body: { projectId, sessionId, model, executionMode: "autonomous" },
    }),
    sendAutomaticallyWhen: ({ messages }) => {
      const lastMessage = messages[messages.length - 1]

      // Ensure we are looking at an assistant message with parts
      if (
        !lastMessage ||
        lastMessage.role !== "assistant" ||
        !lastMessage.parts
      ) {
        return false
      }

      // Find all parts that are tool invocations
      const toolParts = lastMessage.parts.filter(
        (part) => typeof part.type === "string" && part.type.startsWith("tool-")
      )

      // If no tools were called, do not auto-submit
      if (toolParts.length === 0) return false

      const hasAutonomousTool = toolParts.some(
        (part) => part.type === "tool-runAutonomousWorkflow"
      )

      // Only resubmit if ALL tools have successfully completed or errored out
      const allToolsFinished = toolParts.every(
        (part) =>
          "state" in part &&
          (part.state === "output-available" || part.state === "output-error")
      )

      if (!allToolsFinished) return false

      if (hasAutonomousTool) return false

      // If the assistant already produced a final-looking summary,
      // do not auto-resubmit the same turn.
      const assistantText = getAssistantText(lastMessage.parts)
      if (looksLikeCompletionMessage(assistantText)) {
        return false
      }

      // Guard against infinite loops by auto-submitting at most once
      // for the same assistant tool-output state.
      const signature = `${lastMessage.id}:${toolParts
        .map((part) =>
          "toolCallId" in part && typeof part.toolCallId === "string"
            ? `${part.toolCallId}:${"state" in part ? part.state : "unknown"}`
            : `unknown:${"state" in part ? part.state : "unknown"}`
        )
        .sort()
        .join("|")}`

      if (lastAutoSubmitSignature.current === signature) {
        return false
      }

      lastAutoSubmitSignature.current = signature
      return true
    },

    async onToolCall({ toolCall }) {
      const store = useIDEStore.getState()
      let result
      const { toolName, toolCallId, input } = toolCall

      try {
        switch (toolName) {
          case "createFile": {
            const { path, content } = input as { path: string; content: string }
            await store.createFile(path, content)
            result = { success: true, message: `Created ${path}` }
            break
          }
          case "patchFile": {
            const { path, unidiffPatch } = input as {
              path: string
              unidiffPatch: string
            }
            await store.patchFile(path, unidiffPatch)
            result = { success: true, message: `Patched ${path}` }
            break
          }
          case "readFile": {
            const { path } = input as { path: string }
            const content = await store.readFile(path)
            result =
              content !== undefined ? { content } : { error: "File not found" }
            break
          }
          case "listDirectory": {
            const { path } = input as { path: string }
            const nodes = store.listDirectory(path)
            result = { files: nodes.map((n) => n.name) }
            break
          }
          case "searchWorkspace": {
            const { keyword } = input as { keyword: string }
            const matches = store.searchWorkspace(keyword)
            result = { matches }
            break
          }
          case "runCommand": {
            const { command } = input as { command: string }
            const [cmd, ...args] = command.split(" ")
            await store.runCommand(cmd, args)
            result = { success: true, message: `Executed ${command}` }
            break
          }
          case "restartDevServer": {
            const { reason } = (input || {}) as { reason?: string }
            await store.restartDevServer(reason)
            result = {
              success: true,
              message: reason
                ? `Dev server restarted (${reason}).`
                : "Dev server restarted.",
            }
            break
          }
          case "runAutonomousWorkflow": {
            result = {
              success: true,
              message: "Autonomous workflow executes on the server.",
            }
            break
          }
          default:
            result = { error: "Unknown tool" }
        }
      } catch (e) {
        result = { error: String(e) }
      }

      if (chat.addToolOutput) {
        chat.addToolOutput({ tool: toolName, toolCallId, output: result })
      }
    },
  })

  const { messages, sendMessage, setMessages, status } = chat

  useEffect(() => {
    const generating = status === "submitted" || status === "streaming"
    setIsAIGenerating(generating)

    return () => setIsAIGenerating(false)
  }, [status, setIsAIGenerating])

  useEffect(() => {
    if (
      autoSubmit &&
      !hasAutoSubmitted.current &&
      bootStatus === "ready" &&
      messages.length > 0 &&
      messages[messages.length - 1].role === "user"
    ) {
      hasAutoSubmitted.current = true
      sendMessage()
      const newParams = new URLSearchParams(searchParams.toString())
      newParams.delete("autoSubmit")
      router.replace(`?${newParams.toString()}`, { scroll: false })
    }
  }, [autoSubmit, bootStatus, messages, sendMessage, router, searchParams])

  useEffect(() => {
    const lastMessage = messages[messages.length - 1]
    if (!lastMessage || !Array.isArray(lastMessage.parts)) return

    const autonomousPart = lastMessage.parts.find(
      (part: any) =>
        part?.type === "tool-runAutonomousWorkflow" &&
        part?.state === "output-available"
    ) as
      | {
          output?: {
            changedFiles?: string[]
            syncToken?: string
          }
        }
      | undefined

    if (!autonomousPart?.output?.syncToken) return
    if (autonomousPart.output.syncToken === lastAutonomousSyncToken.current)
      return

    lastAutonomousSyncToken.current = autonomousPart.output.syncToken
    const changedFiles = Array.isArray(autonomousPart.output.changedFiles)
      ? autonomousPart.output.changedFiles
      : []
    const shouldRestart = changedFiles.some((path) =>
      RESTART_REQUIRED_FILE_PATTERN.test(path)
    )

    useIDEStore
      .getState()
      .syncProjectFilesFromServer(projectId, changedFiles)
      .then(() => {
        toast.success("Workspace synced", {
          description:
            changedFiles.length > 0
              ? `${changedFiles.length} file(s) updated from autonomous workflow.`
              : "Autonomous workflow reported no changed files.",
        })

        if (shouldRestart) {
          return useIDEStore
            .getState()
            .restartDevServer("Config file changed by autonomous workflow")
            .then(() => {
              toast.success("Dev server restarted", {
                description:
                  "Configuration files changed, so preview was restarted safely.",
              })
            })
        }
      })
      .catch((error) => {
        toast.error("Failed to sync workspace", {
          description: String(error),
        })
      })
  }, [messages, projectId])

  useEffect(() => {
    if (terminalOutput.length > lastScannedLength.current) {
      const newLogs = terminalOutput.slice(lastScannedLength.current)
      lastScannedLength.current = terminalOutput.length

      const errorMatch = newLogs.match(
        /(Failed to compile|ERR!|SyntaxError:|ReferenceError:|Error:)([\s\S]{10,200})/i
      )

      if (errorMatch && status === "ready") {
        const errorMessage = errorMatch[0].trim()
        const promptText = `I got this error in the terminal. Please fix it:\n\`\`\`\n${errorMessage}\n\`\`\``

        if (autoFixEnabled) {
          sendMessage({ text: promptText })
          toast.info("Auto-Fix triggered", {
            id: "error-in-webcontainer",
            description: "AI is analyzing the terminal error.",
          })
        } else {
          toast.error("Build Error Detected", {
            id: "error-in-webcontainer",
            description: "The terminal output reported an error.",
            duration: 10000,
            action: {
              label: "Ask AI to Fix",
              onClick: () => sendMessage({ text: promptText }),
            },
            cancel: { label: "Ignore", onClick: () => {} },
          })
        }
      }
    }
  }, [terminalOutput, autoFixEnabled, sendMessage, status])

  const runtime = useAISDKRuntime(chat)

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <ThreadPrimitive.Root
        className="flex h-full flex-col"
        style={{ background: "var(--background)" }}
      >
        {/* Messages viewport */}
        <ThreadPrimitive.Viewport className="flex-1 overflow-y-auto scroll-smooth px-3 py-4">
          <ThreadPrimitive.Empty>
            <motion.div
              className="mt-12 flex flex-col items-center justify-center gap-3 text-center"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
            >
              <div
                className="flex h-12 w-12 items-center justify-center rounded-2xl"
                style={{
                  background: "var(--muted)",
                  border: "1px solid var(--border)",
                }}
              >
                <HugeiconsIcon
                  icon={SourceCodeIcon}
                  size={22}
                  className="text-primary/70"
                />
              </div>
              <div>
                <p
                  className="text-sm font-medium"
                  style={{ color: "var(--foreground)" }}
                >
                  AI Chat ready
                </p>
                <p
                  className="mt-0.5 text-xs"
                  style={{ color: "var(--muted-foreground)" }}
                >
                  Describe a feature or ask me to modify a file.
                </p>
              </div>
            </motion.div>
          </ThreadPrimitive.Empty>

          <ThreadPrimitive.Messages>
            {({ message }) => {
              if (message.role === "user") return <UserMessage />
              return <AssistantMessage />
            }}
          </ThreadPrimitive.Messages>
        </ThreadPrimitive.Viewport>

        {/* Footer */}
        <div
          className="flex flex-col gap-2 p-3"
          style={{
            borderTop: "1px solid var(--border)",
            background: "color-mix(in oklch, var(--muted) 50%, transparent)",
            backdropFilter: "blur(8px)",
          }}
        >
          {/* Controls row */}
          <div className="flex items-center justify-between px-1">
            <ModelSelector
              models={modelOptions}
              defaultValue={selectedModel}
              size="sm"
              variant="ghost"
              contentClassName="border-border bg-background text-foreground"
            />

            {/* New Chat */}
            <button
              onClick={() => setMessages([])}
              className="flex items-center gap-1.5 rounded-md px-2 py-1 text-xs transition-all"
              style={{
                color: "var(--muted-foreground)",
                border: "1px solid transparent",
              }}
              onMouseEnter={(e) => {
                const el = e.currentTarget
                el.style.color = "var(--foreground)"
                el.style.background = "var(--muted)"
                el.style.borderColor = "var(--border)"
              }}
              onMouseLeave={(e) => {
                const el = e.currentTarget
                el.style.color = "var(--muted-foreground)"
                el.style.background = "transparent"
                el.style.borderColor = "transparent"
              }}
              title="Start a new conversation"
            >
              <svg
                width="12"
                height="12"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 5v14M5 12h14" />
              </svg>
              New Chat
            </button>

            {/* Auto-fix toggle */}
            <label
              className="flex cursor-pointer items-center gap-2 text-xs transition-colors"
              style={{
                color: autoFixEnabled
                  ? "var(--foreground)"
                  : "var(--muted-foreground)",
              }}
            >
              <input
                type="checkbox"
                className="hidden"
                checked={autoFixEnabled}
                onChange={(e) => setAutoFixEnabled(e.target.checked)}
              />
              <div
                className="flex h-4 w-8 items-center rounded-full p-0.5 transition-all duration-200"
                style={{
                  background: autoFixEnabled
                    ? "var(--primary)"
                    : "var(--muted)",
                  border: `1px solid ${
                    autoFixEnabled
                      ? "color-mix(in oklch, var(--primary) 55%, transparent)"
                      : "var(--border)"
                  }`,
                  boxShadow: autoFixEnabled
                    ? "0 0 8px color-mix(in oklch, var(--primary) 20%, transparent)"
                    : "none",
                }}
              >
                <div
                  className="h-3 w-3 rounded-full bg-background transition-transform duration-200"
                  style={{
                    transform: autoFixEnabled
                      ? "translateX(16px)"
                      : "translateX(0)",
                  }}
                />
              </div>
              <HugeiconsIcon icon={MagicWand01Icon} size={13} />
              Auto-Fix
            </label>
          </div>

          {/* Composer */}
          <ComposerPrimitive.Root
            className="flex w-full items-end gap-2 rounded-xl p-1 transition-all duration-200"
            style={{
              background: "var(--background)",
              border: "1px solid var(--border)",
            }}
          >
            <ComposerPrimitive.Input
              placeholder="Ask the AI to build something..."
              className="max-h-32 min-h-9 w-full resize-none bg-transparent px-3 py-2 text-sm outline-none"
              style={{
                color: "var(--foreground)",
              }}
              rows={1}
            />
            <ComposerPrimitive.Send
              className="mr-0.5 mb-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white transition-all disabled:opacity-40"
              style={{
                background: "var(--primary)",
                boxShadow:
                  "0 8px 16px color-mix(in oklch, var(--primary) 22%, transparent)",
              }}
            >
              {status === "submitted" || status === "streaming" ? (
                <HugeiconsIcon
                  icon={Loading03Icon}
                  size={15}
                  className="animate-spin"
                />
              ) : (
                <HugeiconsIcon icon={SentIcon} size={15} />
              )}
            </ComposerPrimitive.Send>
          </ComposerPrimitive.Root>
        </div>
      </ThreadPrimitive.Root>
    </AssistantRuntimeProvider>
  )
}
