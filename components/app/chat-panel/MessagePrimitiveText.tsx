// components/app/chat-panel/MessagePrimitiveText.tsx
import { MessagePartPrimitive } from "@assistant-ui/react"

export default function MessagePartPrimitiveText() {
  return (
    <span className="whitespace-pre-wrap">
      <MessagePartPrimitive.Text />
      <MessagePartPrimitive.InProgress>
        <span className="ml-1 inline-block h-3 w-1.5 animate-pulse bg-blue-400 align-middle" />
      </MessagePartPrimitive.InProgress>
    </span>
  )
}