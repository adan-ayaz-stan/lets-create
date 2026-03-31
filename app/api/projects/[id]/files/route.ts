// app/api/projects/[id]/files/route.ts
import {
  deleteProjectFile,
  getProject,
  getProjectFiles,
  upsertProjectFiles,
} from "@/lib/db/queries"
import { createClient } from "@/lib/server"
import { NextResponse } from "next/server"

// GET /api/projects/[id]/files — return all files for a project
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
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

    const files = await getProjectFiles(id)
    // Return as a flat map { [filePath]: content } for easy consumption
    const map: Record<string, string> = {}
    for (const f of files) map[f.file_path] = f.content
    return NextResponse.json({ files: map })
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}

// POST /api/projects/[id]/files — upsert a batch of files
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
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

    const { files } = (await request.json()) as {
      files: Record<string, string>
    }
    if (!files || typeof files !== "object") {
      return NextResponse.json(
        { error: "`files` must be an object" },
        { status: 400 }
      )
    }

    await upsertProjectFiles(id, files)
    return NextResponse.json({ saved: Object.keys(files).length })
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}

// DELETE /api/projects/[id]/files — delete a file
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const userId = user.id

  const { id } = await params
  try {
    const project = await getProject(id)
    if (!project || project.user_id !== userId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    // Grab the file path from the URL query parameters
    const { searchParams } = new URL(request.url)
    const filePath = searchParams.get("path")

    if (!filePath) {
      return NextResponse.json(
        { error: "File path is required" },
        { status: 400 }
      )
    }

    await deleteProjectFile(id, filePath)
    return new NextResponse(null, { status: 204 })
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
