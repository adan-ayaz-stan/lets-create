// components/app/chat-panel/UserMessage.tsx
import { MessagePrimitive } from "@assistant-ui/react"
import MessagePartPrimitiveText from "./MessagePrimitiveText"

export default function UserMessage() {
  return (
    <MessagePrimitive.Root className="mb-4 flex justify-end">
      <div className="flex max-w-[85%] flex-col items-end gap-1">
        <div className="rounded-2xl rounded-tr-sm bg-blue-600 px-4 py-2 text-sm text-white">
          <MessagePrimitive.Parts>
            {({ part }) => {
              if (part.type === "text") return <MessagePartPrimitiveText />
              return null
            }}
          </MessagePrimitive.Parts>
        </div>
      </div>
    </MessagePrimitive.Root>
  )
}