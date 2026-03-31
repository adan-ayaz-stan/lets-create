// app/api/projects/[id]/chat-sessions/route.ts
import { createChatSession, getChatSessions, getProject } from "@/lib/db/queries"
import { createClient } from "@/lib/server"
import { NextResponse } from "next/server"

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const userId = user.id

  const { id } = await params
  try {
    const project = await getProject(id)
    if (!project || project.user_id !== userId) {
      return NextResponse.json({ error: "Not found or Forbidden" }, { status: 404 })
    }

    const sessions = await getChatSessions(id)
    return NextResponse.json(sessions)
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const userId = user.id

  const { id } = await params
  try {
    const project = await getProject(id)
    if (!project || project.user_id !== userId) {
      return NextResponse.json({ error: "Not found or Forbidden" }, { status: 404 })
    }

    const body = await request.json().catch(() => ({}))
    const title = typeof body.title === "string" && body.title.trim() ? body.title.trim() : "New Chat"
    
    const session = await createChatSession(id, title)
    return NextResponse.json(session, { status: 201 })
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}