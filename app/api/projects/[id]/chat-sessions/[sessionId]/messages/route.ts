// app/api/projects/[id]/chat-sessions/[sessionId]/messages/route.ts
import { getProject, getSessionMessages } from "@/lib/db/queries"
import { createClient } from "@/lib/server"
import { NextResponse } from "next/server"

type Ctx = { params: Promise<{ id: string; sessionId: string }> }

export async function GET(_request: Request, { params }: Ctx) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const userId = user.id

  const { id, sessionId } = await params
  try {
    const project = await getProject(id)
    if (!project || project.user_id !== userId)
      return NextResponse.json({ error: "Not found" }, { status: 404 })

    const messages = await getSessionMessages(sessionId)
    return NextResponse.json(messages)
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
