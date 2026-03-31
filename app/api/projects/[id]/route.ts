// app/api/projects/[id]/route.ts
import { deleteProject, getProject, updateProject } from "@/lib/db/queries"
import { createClient } from "@/lib/server"
import { NextResponse } from "next/server"

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const userId = user.id

  const { id } = await params
  try {
    const project = await getProject(id)
    if (!project)
      return NextResponse.json({ error: "Not found" }, { status: 404 })
    if (project.user_id !== userId)
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    return NextResponse.json(project)
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const userId = user.id

  const { id } = await params
  try {
    const project = await getProject(id)
    if (!project)
      return NextResponse.json({ error: "Not found" }, { status: 404 })
    if (project.user_id !== userId)
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })

    const body = await request.json()
    const updates: Record<string, string> = {}
    if (typeof body.name === "string" && body.name.trim())
      updates.name = body.name.trim()
    if (typeof body.description === "string")
      updates.description = body.description

    if (Object.keys(updates).length === 0) {
      return NextResponse.json(
        { error: "No valid fields to update" },
        { status: 400 }
      )
    }

    const updated = await updateProject(id, updates)
    return NextResponse.json(updated)
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const userId = user.id

  const { id } = await params
  try {
    const project = await getProject(id)
    if (!project)
      return NextResponse.json({ error: "Not found" }, { status: 404 })
    if (project.user_id !== userId)
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })

    await deleteProject(id)
    return new NextResponse(null, { status: 204 })
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
