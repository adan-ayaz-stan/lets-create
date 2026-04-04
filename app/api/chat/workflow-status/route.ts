// app/api/chat/workflow-status/route.ts
import { getProject } from "@/lib/db/queries"
import { createClient } from "@/lib/server"
import { NextResponse } from "next/server"
import { getWorkflowStatus } from "../../../../lib/agent/workflow-status"

export async function GET(request: Request) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const { searchParams } = new URL(request.url)
  const projectId = searchParams.get("projectId")
  const sessionId = searchParams.get("sessionId")

  if (!projectId || !sessionId) {
    return NextResponse.json(
      { error: "Missing projectId or sessionId" },
      { status: 400 }
    )
  }

  const project = await getProject(projectId)
  if (!project) {
    return NextResponse.json({ error: "Not found" }, { status: 404 })
  }

  if (project.user_id !== user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  const status = await getWorkflowStatus({ projectId, sessionId })

  return NextResponse.json(
    {
      status,
      deprecated: true,
      message:
        "This endpoint is deprecated. Prefer /api/workflow/stream/[runId] for live workflow progress.",
    },
    {
      headers: {
        Deprecation: "true",
      },
    }
  )
}
