// app/projects/page.tsx
import ProjectDashboard from "@/components/ProjectDashboard"
import {
  addMessage,
  createChatSession,
  createProject,
  deleteProject,
  getProject,
  getProjects,
} from "@/lib/db/queries"
import { isProjectTemplateId } from "@/lib/project-templates/registry"
import { createClient } from "@/lib/server"
import type { Metadata } from "next"
import { redirect } from "next/navigation"

export const metadata: Metadata = {
  title: "Dashboard",
  description:
    "Manage your projects, start new generations, and track your AI-assisted build workflow.",
}

export default async function HomePage() {
  const supabase = await createClient()
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser()

  if (error || !user) {
    redirect("/auth/login")
  }

  const userId = user.id
  const userEmail = user.email ?? ""

  // No need for Promise.all anymore since we already have the user data
  const projects = await getProjects(userId)

  async function initiateGeneration(input: {
    prompt: string
    templateId?: string
  }) {
    "use server"

    const supabase = await createClient()
    const {
      data: { user: actionUser },
    } = await supabase.auth.getUser()

    if (!actionUser?.id) {
      throw new Error("Unauthorized")
    }

    const trimmedPrompt =
      typeof input.prompt === "string" ? input.prompt.trim() : ""
    if (!trimmedPrompt) {
      throw new Error("Prompt is required")
    }

    const templateId =
      typeof input.templateId === "string" &&
      isProjectTemplateId(input.templateId)
        ? input.templateId
        : undefined

    const projectName = trimmedPrompt.slice(0, 60) || "Untitled Project"
    const project = await createProject(actionUser.id, projectName, "")
    const session = await createChatSession(project.id, projectName)
    await addMessage(project.id, session.id, "user", trimmedPrompt)

    return {
      projectId: project.id,
      sessionId: session.id,
      projectName: project.name,
      templateId,
    }
  }

  async function removeProject(projectId: string) {
    "use server"

    const supabase = await createClient()
    const {
      data: { user: actionUser },
    } = await supabase.auth.getUser()

    if (!actionUser?.id) {
      throw new Error("Unauthorized")
    }

    const project = await getProject(projectId)
    if (!project) {
      throw new Error("Project not found")
    }
    if (project.user_id !== actionUser.id) {
      throw new Error("Forbidden")
    }

    await deleteProject(projectId)
  }

  return (
    <ProjectDashboard
      projects={projects}
      userEmail={userEmail}
      onInitiateGeneration={initiateGeneration}
      onDeleteProject={removeProject}
    />
  )
}
