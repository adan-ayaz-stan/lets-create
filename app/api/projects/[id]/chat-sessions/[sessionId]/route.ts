// app/api/projects/[id]/chat-sessions/[sessionId]/route.ts
import { deleteChatSession, getProject, updateChatSessionTitle } from "@/lib/db/queries"
import { createClient } from "@/lib/server"
import { NextResponse } from "next/server"

type Ctx = { params: Promise<{ id: string; sessionId: string }> }

export async function DELETE(_request: Request, { params }: Ctx) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const userId = user.id

  const { id, sessionId } = await params
  try {
    const project = await getProject(id)
    if (!project || project.user_id !== userId) return NextResponse.json({ error: "Not found" }, { status: 404 })

    await deleteChatSession(sessionId)
    return new NextResponse(null, { status: 204 })
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}

export async function PATCH(request: Request, { params }: Ctx) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const userId = user.id

  const { id, sessionId } = await params
  try {
    const project = await getProject(id)
    if (!project || project.user_id !== userId) return NextResponse.json({ error: "Not found" }, { status: 404 })

    const { title } = await request.json()
    if (title) await updateChatSessionTitle(sessionId, title)
    
    return NextResponse.json({ success: true })
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}