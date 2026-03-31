import {
  getAgentRun,
  getProgressSince,
  getProjectFiles,
} from "@/lib/db/queries"
import { createClient } from "@/lib/server"

export async function GET(
  req: Request,
  { params }: { params: { runId: string } }
) {
  const runId = params.runId

  // Verify the user has access to this run
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return new Response("Unauthorized", { status: 401 })

  const run = await getAgentRun(runId)
  if (!run || run.user_id !== user.id) {
    return new Response("Forbidden", { status: 403 })
  }

  const stream = new ReadableStream({
    async start(controller) {
      const enc = (data: object) =>
        controller.enqueue(`data: ${JSON.stringify(data)}\n\n`)

      // Poll for progress events
      let lastId = 0
      let isTerminal = false

      const interval = setInterval(async () => {
        try {
          // Get new progress rows since last poll
          const rows = await getProgressSince(runId, lastId)
          for (const row of rows) {
            lastId = row.id
            enc({
              type: "progress",
              node: row.node,
              level: row.level,
              message: row.message,
              metadata: row.metadata,
              timestamp: row.created_at,
            })
          }

          // Check if run is terminal
          const updatedRun = await getAgentRun(runId)
          if (
            updatedRun?.status === "completed" ||
            updatedRun?.status === "failed"
          ) {
            if (!isTerminal) {
              isTerminal = true
              const files = await getProjectFiles(updatedRun.project_id)
              enc({
                type: "done",
                success: updatedRun.status === "completed",
                files,
                summary: updatedRun.execution_summary,
                duration: updatedRun.duration_ms,
              })
              clearInterval(interval)
              controller.close()
            }
          }
        } catch (error) {
          console.error("Error polling progress:", error)
          enc({
            type: "error",
            message: error instanceof Error ? error.message : String(error),
          })
          clearInterval(interval)
          controller.close()
        }
      }, 800)

      // Clean up on abort
      req.signal.addEventListener("abort", () => {
        clearInterval(interval)
        controller.close()
      })
    },
  })

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "Access-Control-Allow-Origin": "*",
    },
  })
}
