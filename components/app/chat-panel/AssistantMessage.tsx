import { MarkdownText } from "@/components/markdown-text"
import { ToolFallback } from "@/components/tool-fallback"
import { MessagePrimitive } from "@assistant-ui/react"
import { SourceCodeIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"

export default function AssistantMessage() {
  return (
    <MessagePrimitive.Root className="mb-6 flex justify-start gap-3">
      <div className="mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-blue-500/20 text-blue-400">
        <HugeiconsIcon icon={SourceCodeIcon} size={14} />
      </div>

      <div className="flex w-full max-w-[85%] flex-col gap-2">
        <MessagePrimitive.Parts>
          {({ part }) => {
            // Render rich Markdown
            if (part.type === "text") {
              return <MarkdownText key={part.text} />
            }

            if (
              typeof part.type === "string" &&
              part.type.startsWith("tool-")
            ) {
              const toolName = part.type.replace("tool-", "")
              const state = "state" in part ? part.state : "unknown"
              const output = "output" in part ? part.output : undefined

              return (
                <div
                  key={`${toolName}-${"toolCallId" in part ? part.toolCallId : String(state)}`}
                  className="rounded-md border border-blue-500/20 bg-blue-500/5 px-3 py-2"
                >
                  <p className="text-xs text-blue-300">
                    Tool: {toolName} ({String(state)})
                  </p>
                  {output !== undefined ? (
                    <pre className="mt-1 text-[11px] whitespace-pre-wrap text-slate-300">
                      {typeof output === "string"
                        ? output
                        : JSON.stringify(output, null, 2)}
                    </pre>
                  ) : null}
                </div>
              )
            }

            // Render beautiful interactive tool states
            if (part.type === "tool-call") {
              return <ToolFallback key={part.toolCallId} {...part} />
            }
            return null
          }}
        </MessagePrimitive.Parts>

        <MessagePrimitive.Error>
          <div className="mt-2 rounded-md border border-red-500/20 bg-red-500/10 px-3 py-2 text-xs text-red-400">
            Something went wrong connecting to the AI.
          </div>
        </MessagePrimitive.Error>
      </div>
    </MessagePrimitive.Root>
  )
}
