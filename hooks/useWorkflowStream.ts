// hooks/useWorkflowStream.ts
import { useEffect, useState } from "react"

export type WorkflowEvent = {
  type: "progress" | "heartbeat" | "done" | "error"
  node?: string
  level?: string
  message?: string
  id?: number
  timestamp?: string
  success?: boolean
  runId?: string
  durationMs?: number
  error?: string | null
}

export type UseWorkflowStreamReturn = {
  events: WorkflowEvent[]
  isComplete: boolean
  error: string | null
}

/**
 * Hook to stream workflow progress in real-time via SSE
 * @param runId - The workflow run ID, or null to disable streaming
 * @returns Object with accumulated events, completion status, and any errors
 */
export function useWorkflowStream(
  runId: string | null
): UseWorkflowStreamReturn {
  const [state, setState] = useState<UseWorkflowStreamReturn>({
    events: [],
    isComplete: false,
    error: null,
  })

  useEffect(() => {
    if (!runId) {
      setState({
        events: [],
        isComplete: false,
        error: null,
      })
      return
    }

    setState({
      events: [],
      isComplete: false,
      error: null,
    })

    const eventSource = new EventSource(`/api/workflow/stream/${runId}`)
    let isMounted = true
    let finished = false

    eventSource.onmessage = (event) => {
      if (!isMounted) return

      try {
        const data = JSON.parse(event.data) as WorkflowEvent

        if (data.type === "heartbeat") {
          // Ignore heartbeats, they're just to keep the connection alive
          return
        }

        if (data.type === "done") {
          finished = true
          setState((prev) => ({
            ...prev,
            events: [...prev.events, data],
            isComplete: true,
          }))
          eventSource.close()
          return
        }

        if (data.type === "error") {
          finished = true
          setState((prev) => ({
            ...prev,
            error: data.message || "Unknown stream error",
            events: [...prev.events, data],
          }))
          eventSource.close()
          return
        }

        // progress events
        setState((prev) => ({
          ...prev,
          events: [...prev.events, data],
        }))
      } catch (parseError) {
        const message =
          parseError instanceof Error ? parseError.message : String(parseError)
        setState((prev) => ({
          ...prev,
          error: `Failed to parse stream event: ${message}`,
        }))
        eventSource.close()
      }
    }

    eventSource.onerror = () => {
      if (isMounted && !finished) {
        setState((prev) => ({
          ...prev,
          error: "Connection lost to workflow stream",
        }))
        eventSource.close()
      }
    }

    // Cleanup
    return () => {
      isMounted = false
      eventSource.close()
    }
  }, [runId])

  return state
}
