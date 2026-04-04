// components/app/generation/ChatPanel.tsx
"use client"

import {
  AssistantRuntimeProvider,
  ComposerPrimitive,
  ThreadPrimitive,
} from "@assistant-ui/react"
import { useAISDKRuntime } from "@assistant-ui/react-ai-sdk"
import {
  CheckmarkCircle02Icon,
  Loading03Icon,
  MagicWand01Icon,
  SentIcon,
  SourceCodeIcon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { DefaultChatTransport, UIMessage } from "ai"
import { useChat } from "@ai-sdk/react"
import { motion } from "motion/react"
import { useRouter, useSearchParams } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"

import { ModelSelector } from "@/components/model-selector"
import AssistantMessage from "../chat-panel/AssistantMessage"
import UserMessage from "../chat-panel/UserMessage"
import { appConfig } from "@/config/app.config"
import { useWorkflowStream } from "@/hooks/useWorkflowStream"
import { useIDEStore } from "@/store/useIDEStore"

interface ChatPanelProps {
  projectId: string
  sessionId: string
  initialMessages: UIMessage[]
  model?: string
  autoSubmit?: boolean
}

// Colour coding for progress event levels in the feed
const LEVEL_STYLES: Record<string, { badge: string; dot: string }> = {
  info:    { badge: "var(--primary)",     dot: "var(--primary)" },
  success: { badge: "hsl(142 70% 45%)",  dot: "hsl(142 70% 45%)" },
  warning: { badge: "hsl(38 92% 50%)",   dot: "hsl(38 92% 50%)" },
  error:   { badge: "var(--destructive)", dot: "var(--destructive)" },
}

export default function ChatPanel({
  projectId,
  sessionId,
  initialMessages,
  model,
  autoSubmit,
}: ChatPanelProps) {
  const router      = useRouter()
  const searchParams = useSearchParams()

  // ── IDE store selectors ──────────────────────────────────────────────────
  const bootStatus          = useIDEStore((s) => s.bootStatus)
  const terminalOutput      = useIDEStore((s) => s.terminalOutput)
  const autoFixEnabled      = useIDEStore((s) => s.autoFixEnabled)
  const setAutoFixEnabled   = useIDEStore((s) => s.setAutoFixEnabled)
  const setIsAIGenerating   = useIDEStore((s) => s.setIsAIGenerating)

  // ── Model options ────────────────────────────────────────────────────────
  const modelOptions = appConfig.ai.availableModels.map((id) => ({
    id,
    name: appConfig.ai.modelDisplayNames[id] ?? id,
  }))
  const selectedModel = modelOptions.some((m) => m.id === model)
    ? model!
    : appConfig.ai.defaultModel

  // ── Refs ─────────────────────────────────────────────────────────────────
  const hasAutoSubmitted   = useRef(false)
  const lastScannedLength  = useRef(0)
  // Track which runIds we have already started streaming so we don't re-open
  const seenRunIds         = useRef<Set<string>>(new Set())

  // ── Workflow stream state ────────────────────────────────────────────────
  const [currentRunId, setCurrentRunId] = useState<string | null>(null)
  const { events: workflowEvents, isComplete, error: streamError } =
    useWorkflowStream(currentRunId)

  // ── Chat ─────────────────────────────────────────────────────────────────
  const chat = useChat({
    id: sessionId,
    messages: initialMessages,
    transport: new DefaultChatTransport({
      api: "/api/chat",
      body: { projectId, sessionId, model: selectedModel },
    }),
  })

  const { messages, sendMessage, setMessages, status } = chat
  const runtime = useAISDKRuntime(chat)

  // ── Detect startWorkflow tool output → open SSE stream ──────────────────
  // Parts from the ai-sdk are typed as `tool-{toolName}` with a `state` field.
  // We only act once per runId (guarded by seenRunIds ref).
  useEffect(() => {
    const lastMessage = messages[messages.length - 1]
    if (
      !lastMessage ||
      lastMessage.role !== "assistant" ||
      !Array.isArray(lastMessage.parts)
    ) {
      return
    }

    for (const part of lastMessage.parts as any[]) {
      if (
        part?.type === "tool-startWorkflow" &&
        part?.state === "output-available" &&
        part?.output &&
        typeof part.output === "object" &&
        typeof part.output.runId === "string"
      ) {
        const runId: string = part.output.runId
        if (!seenRunIds.current.has(runId)) {
          seenRunIds.current.add(runId)
          setCurrentRunId(runId)
        }
        break
      }
    }
  }, [messages])

  // ── Handle SSE workflow completion ───────────────────────────────────────
  useEffect(() => {
    if (!isComplete) return

    const doneEvent = workflowEvents.find((e) => e.type === "done") as
      | { type: "done"; success: boolean; changedFiles?: string[]; error?: string | null }
      | undefined

    if (!doneEvent) return

    const run = async () => {
      try {
        await useIDEStore
          .getState()
          .handleWorkflowComplete(projectId, doneEvent.changedFiles ?? [])

        if (doneEvent.success) {
          toast.success("Build complete", {
            description: `${
              workflowEvents.filter((e) => e.type === "progress").length
            } steps finished.`,
          })
        } else {
          toast.warning("Build finished with warnings", {
            description: doneEvent.error ?? "Verification found some issues.",
          })
        }
      } catch (err) {
        toast.error("Failed to apply workflow output", {
          description: String(err),
        })
      } finally {
        setCurrentRunId(null)
      }
    }

    run()
  // Only fire when isComplete flips to true, not on every event array change
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isComplete])

  // ── Sync AI generating flag ──────────────────────────────────────────────
  useEffect(() => {
    const generating = status === "submitted" || status === "streaming"
    setIsAIGenerating(generating)
    return () => setIsAIGenerating(false)
  }, [status, setIsAIGenerating])

  // ── Auto-submit on mount when flag is set ────────────────────────────────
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
      const next = new URLSearchParams(searchParams.toString())
      next.delete("autoSubmit")
      router.replace(`?${next.toString()}`, { scroll: false })
    }
  }, [autoSubmit, bootStatus, messages, sendMessage, router, searchParams])

  // ── Terminal error → auto-fix ────────────────────────────────────────────
  useEffect(() => {
    if (terminalOutput.length <= lastScannedLength.current) return

    const newLogs = terminalOutput.slice(lastScannedLength.current)
    lastScannedLength.current = terminalOutput.length

    const match = newLogs.match(
      /(Failed to compile|ERR!|SyntaxError:|ReferenceError:|Error:)([\s\S]{10,200})/i,
    )

    if (!match || status !== "ready") return

    const errorText  = match[0].trim()
    const promptText = `I got this error in the terminal. Please fix it:\n\`\`\`\n${errorText}\n\`\`\``

    if (autoFixEnabled) {
      sendMessage({ text: promptText })
      toast.info("Auto-Fix triggered", {
        id: "error-in-webcontainer",
        description: "AI is analysing the terminal error.",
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
  }, [terminalOutput, autoFixEnabled, sendMessage, status])

  // ── Derived: progress events to display ─────────────────────────────────
  const progressEvents = workflowEvents.filter((e) => e.type === "progress")
  const isWorkflowRunning = !!currentRunId && !isComplete

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <ThreadPrimitive.Root
        className="flex h-full flex-col"
        style={{ background: "var(--background)" }}
      >
        {/* ── Messages viewport ──────────────────────────────────────────── */}
        <ThreadPrimitive.Viewport className="flex-1 overflow-y-auto scroll-smooth px-3 py-4">

          {/* Empty state */}
          <ThreadPrimitive.Empty>
            <motion.div
              className="mt-12 flex flex-col items-center justify-center gap-3 text-center"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
            >
              <div
                className="flex h-12 w-12 items-center justify-center rounded-2xl"
                style={{ background: "var(--muted)", border: "1px solid var(--border)" }}
              >
                <HugeiconsIcon icon={SourceCodeIcon} size={22} className="text-primary/70" />
              </div>
              <div>
                <p className="text-sm font-medium" style={{ color: "var(--foreground)" }}>
                  AI Chat ready
                </p>
                <p className="mt-0.5 text-xs" style={{ color: "var(--muted-foreground)" }}>
                  Describe a feature or ask me to modify a file.
                </p>
              </div>
            </motion.div>
          </ThreadPrimitive.Empty>

          {/* Chat messages */}
          <ThreadPrimitive.Messages>
            {({ message }) => {
              if (message.role === "user") return <UserMessage />
              return <AssistantMessage />
            }}
          </ThreadPrimitive.Messages>

          {/* ── Workflow progress feed ────────────────────────────────────── */}
          {(currentRunId || progressEvents.length > 0) && (
            <div className="mt-4 space-y-1.5">
              {/* Section header */}
              <div
                className="flex items-center gap-2 px-1 pb-1 text-[10px] uppercase tracking-widest"
                style={{ color: "var(--muted-foreground)", fontFamily: "'DM Mono', monospace" }}
              >
                {isWorkflowRunning ? (
                  <HugeiconsIcon icon={Loading03Icon} size={10} className="animate-spin" />
                ) : (
                  <HugeiconsIcon icon={CheckmarkCircle02Icon} size={10} />
                )}
                Workflow {isWorkflowRunning ? "running" : "complete"}
              </div>

              {/* Individual progress lines */}
              {progressEvents.map((event, idx) => {
                const level  = (event as any).level ?? "info"
                const node   = (event as any).node  ?? "agent"
                const styles = LEVEL_STYLES[level] ?? LEVEL_STYLES.info

                return (
                  <motion.div
                    key={idx}
                    className="flex items-start gap-2.5 rounded-md px-3 py-2"
                    style={{
                      background: "color-mix(in oklch, var(--muted) 45%, transparent)",
                      border: "1px solid var(--border)",
                    }}
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.18 }}
                  >
                    {/* Coloured node badge */}
                    <span
                      className="mt-0.5 inline-flex shrink-0 items-center rounded-full px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide"
                      style={{
                        background: `color-mix(in oklch, ${styles.badge} 18%, transparent)`,
                        color: styles.badge,
                        border: `1px solid color-mix(in oklch, ${styles.badge} 35%, var(--border))`,
                        fontFamily: "'DM Mono', monospace",
                      }}
                    >
                      {node}
                    </span>

                    {/* Message */}
                    <p
                      className="flex-1 text-xs leading-relaxed"
                      style={{ color: "var(--foreground)" }}
                    >
                      {(event as any).message}
                    </p>
                  </motion.div>
                )
              })}

              {/* Spinner while more events are expected */}
              {isWorkflowRunning && (
                <div
                  className="flex items-center gap-2 rounded-md px-3 py-2 text-[11px]"
                  style={{
                    color: "var(--muted-foreground)",
                    background: "color-mix(in oklch, var(--primary) 6%, transparent)",
                    border: "1px solid color-mix(in oklch, var(--primary) 20%, var(--border))",
                  }}
                >
                  <HugeiconsIcon icon={Loading03Icon} size={11} className="animate-spin" />
                  <span>Working on it…</span>
                </div>
              )}

              {/* Stream error */}
              {streamError && (
                <div
                  className="rounded-md px-3 py-2 text-xs"
                  style={{
                    color: "var(--destructive)",
                    background: "color-mix(in oklch, var(--destructive) 12%, transparent)",
                    border: "1px solid color-mix(in oklch, var(--destructive) 28%, var(--border))",
                  }}
                >
                  Stream error: {streamError}
                </div>
              )}
            </div>
          )}
        </ThreadPrimitive.Viewport>

        {/* ── Footer ─────────────────────────────────────────────────────── */}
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
              onClick={() => {
                setMessages([])
                setCurrentRunId(null)
                seenRunIds.current.clear()
              }}
              className="flex items-center gap-1.5 rounded-md px-2 py-1 text-xs transition-all"
              style={{ color: "var(--muted-foreground)", border: "1px solid transparent" }}
              onMouseEnter={(e) => {
                e.currentTarget.style.color = "var(--foreground)"
                e.currentTarget.style.background = "var(--muted)"
                e.currentTarget.style.borderColor = "var(--border)"
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.color = "var(--muted-foreground)"
                e.currentTarget.style.background = "transparent"
                e.currentTarget.style.borderColor = "transparent"
              }}
              title="Start a new conversation"
            >
              <svg
                width="12" height="12" viewBox="0 0 24 24"
                fill="none" stroke="currentColor" strokeWidth="2.5"
                strokeLinecap="round" strokeLinejoin="round"
              >
                <path d="M12 5v14M5 12h14" />
              </svg>
              New Chat
            </button>

            {/* Auto-fix toggle */}
            <label
              className="flex cursor-pointer items-center gap-2 text-xs transition-colors"
              style={{ color: autoFixEnabled ? "var(--foreground)" : "var(--muted-foreground)" }}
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
                  background: autoFixEnabled ? "var(--primary)" : "var(--muted)",
                  border: `1px solid ${autoFixEnabled
                    ? "color-mix(in oklch, var(--primary) 55%, transparent)"
                    : "var(--border)"}`,
                  boxShadow: autoFixEnabled
                    ? "0 0 8px color-mix(in oklch, var(--primary) 20%, transparent)"
                    : "none",
                }}
              >
                <div
                  className="h-3 w-3 rounded-full bg-background transition-transform duration-200"
                  style={{ transform: autoFixEnabled ? "translateX(16px)" : "translateX(0)" }}
                />
              </div>
              <HugeiconsIcon icon={MagicWand01Icon} size={13} />
              Auto-Fix
            </label>
          </div>

          {/* Orchestrator streaming indicator */}
          {(status === "submitted" || status === "streaming") && (
            <div
              className="flex items-center gap-2 rounded-md px-2 py-1 text-[11px]"
              style={{
                color: "var(--muted-foreground)",
                background: "color-mix(in oklch, var(--primary) 8%, transparent)",
                border: "1px solid color-mix(in oklch, var(--primary) 25%, var(--border))",
              }}
            >
              <HugeiconsIcon icon={Loading03Icon} size={12} className="animate-spin" />
              <span>Orchestrator thinking…</span>
            </div>
          )}

          {/* Composer */}
          <ComposerPrimitive.Root
            className="flex w-full items-end gap-2 rounded-xl p-1 transition-all duration-200"
            style={{ background: "var(--background)", border: "1px solid var(--border)" }}
          >
            <ComposerPrimitive.Input
              placeholder="Ask the AI to build something…"
              className="max-h-32 min-h-9 w-full resize-none bg-transparent px-3 py-2 text-sm outline-none"
              style={{ color: "var(--foreground)" }}
              rows={1}
            />
            <ComposerPrimitive.Send
              className="mr-0.5 mb-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white transition-all disabled:opacity-40"
              style={{
                background: "var(--primary)",
                boxShadow: "0 8px 16px color-mix(in oklch, var(--primary) 22%, transparent)",
              }}
            >
              {status === "submitted" || status === "streaming" ? (
                <HugeiconsIcon icon={Loading03Icon} size={15} className="animate-spin" />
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