import { MessagePrimitive } from "@assistant-ui/react"
import { MarkdownText } from "@/components/markdown-text"
import { ToolFallback } from "@/components/tool-fallback"
import { HugeiconsIcon } from "@hugeicons/react"
import { SourceCodeIcon } from "@hugeicons/core-free-icons"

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