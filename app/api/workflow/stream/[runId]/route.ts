// app/api/workflow/stream/[runId]/route.ts
import { getAgentRun, getProgressSince } from "@/lib/db/queries"
import { createClient } from "@/lib/server"

export async function GET(
  request: Request,
  { params }: { params: Promise<{ runId: string }> }
) {
  const { runId } = await params
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return new Response("Unauthorized", { status: 401 })
  }

  if (!runId) {
    return new Response("Missing runId", { status: 400 })
  }

  // Verify the user owns this run
  const agentRun = await getAgentRun(runId)
  if (!agentRun || agentRun.user_id !== user.id) {
    return new Response("Forbidden", { status: 403 })
  }

  const encoder = new TextEncoder()
  const enc = (data: unknown) =>
    encoder.encode(`data: ${JSON.stringify(data)}\n\n`)

  const stream = new ReadableStream({
    async start(controller) {
      let lastId = 0
      let closed = false
      let timeoutHandle: ReturnType<typeof setTimeout> | null = null
      let lastHeartbeatAt = 0
      const startTime = Date.now()
      const maxDuration = 10 * 60 * 1000 // 10 minutes
      const heartbeatIntervalMs = 15_000

      const closeStream = () => {
        if (closed) return
        closed = true
        if (timeoutHandle) {
          clearTimeout(timeoutHandle)
          timeoutHandle = null
        }
        controller.close()
      }

      const pollLoop = async () => {
        if (closed || request.signal.aborted) {
          closeStream()
          return
        }

        try {
          const progress = await getProgressSince(runId, lastId)

          if (progress.length > 0) {
            for (const event of progress) {
              lastId = Math.max(lastId, event.id || 0)

              const data = {
                type: "progress",
                node: event.node,
                level: event.level,
                message: event.message,
                id: event.id,
                timestamp: new Date(event.created_at).toISOString(),
              }

              controller.enqueue(enc(data))
            }
          }

          // Get latest run status
          const updatedRun = await getAgentRun(runId)

          if (
            updatedRun?.status === "completed" ||
            updatedRun?.status === "failed"
          ) {
            const durationMs =
              Date.now() - new Date(updatedRun.created_at).getTime()

            const fullProgress = await getProgressSince(runId, 0)
            let normalizedChangedFiles: string[] = []
            for (const progressEvent of fullProgress) {
              const metadata = progressEvent.metadata
              if (
                !metadata ||
                typeof metadata !== "object" ||
                Array.isArray(metadata)
              ) {
                continue
              }

              const candidate = (metadata as Record<string, unknown>)
                .changedFiles
              if (Array.isArray(candidate)) {
                normalizedChangedFiles = candidate.filter(
                  (value): value is string => typeof value === "string"
                )
                break
              }
            }

            const doneData = {
              type: "done",
              success: updatedRun.status === "completed",
              runId,
              durationMs,
              error: updatedRun.error_summary ?? null,
              changedFiles: normalizedChangedFiles,
            }

            controller.enqueue(enc(doneData))
            closeStream()
            return
          }

          // Check if we've exceeded max duration
          if (Date.now() - startTime > maxDuration) {
            const errorData = {
              type: "error",
              message:
                "Workflow monitoring timeout: run did not complete within 10 minutes",
            }
            controller.enqueue(enc(errorData))
            closeStream()
            return
          }

          // Emit heartbeat every 15s if no updates and run is still active.
          if (
            progress.length === 0 &&
            updatedRun?.status !== "completed" &&
            updatedRun?.status !== "failed" &&
            Date.now() - lastHeartbeatAt >= heartbeatIntervalMs
          ) {
            const heartbeat = { type: "heartbeat" }
            controller.enqueue(enc(heartbeat))
            lastHeartbeatAt = Date.now()
          }

          // Schedule next poll
          timeoutHandle = setTimeout(pollLoop, 800)
        } catch (error) {
          if (closed) return
          const message = error instanceof Error ? error.message : String(error)
          const errorData = {
            type: "error",
            message: `Stream error: ${message}`,
          }
          controller.enqueue(enc(errorData))
          closeStream()
        }
      }

      // Start polling
      pollLoop()

      // Handle client disconnect
      request.signal.addEventListener("abort", () => {
        closeStream()
      })
    },
  })

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Credentials": "true",
    },
  })
}
