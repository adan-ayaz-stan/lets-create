// app/generation/page.tsx
import GenerationNew from "@/components/GenerationNew"
import {
  createChatSession,
  getChatSessions,
  getProject,
  getProjectFiles,
  getSessionMessages,
} from "@/lib/db/queries"
import { getTemplateFiles } from "@/lib/project-templates/load-template"
import { getProjectTemplateById } from "@/lib/project-templates/registry"
import { createTemplateRuntimeMeta } from "@/lib/project-templates/runtime"
import {
  TEMPLATE_RUNTIME_META_FILE,
  type ProjectTemplateRuntimeConfig,
} from "@/lib/project-templates/types"
import { createClient } from "@/lib/server"
import { UIMessage } from "ai"
import type { Metadata } from "next"
import { redirect } from "next/navigation"

export const metadata: Metadata = {
  title: "Generation",
  description:
    "Generate and iterate on your project with AI, chat history, and live file context.",
}

export default async function GenerationPage({
  searchParams,
}: {
  searchParams: Promise<{
    project?: string
    model?: string
    autoSubmit?: string
    template?: string
  }>
}) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const resolvedParams = await searchParams
  const projectId = resolvedParams.project
  const model = resolvedParams.model
  const autoSubmit = resolvedParams.autoSubmit
  const selectedTemplate = getProjectTemplateById(resolvedParams.template)

  // 1. Kick out unauthorized users or missing project IDs
  if (!user || !projectId) {
    redirect("/")
  }

  const userId = user.id

  // 2. Verify the project exists and belongs to this user
  const project = await getProject(projectId)
  if (!project || project.user_id !== userId) {
    redirect("/")
  }

  // 1. Get the session
  const sessions = await getChatSessions(projectId)
  const activeSession =
    sessions[0] || (await createChatSession(projectId, "Default Chat"))

  // 2. Fetch historical messages
  const history = await getSessionMessages(activeSession.id)

  // 3. Format messages for Vercel AI SDK v5 (Strict UIMessage format)
  const initialMessages: UIMessage[] = history.map((msg) => {
    const parts: UIMessage["parts"] = []

    // Map the string content to a strictly typed Text part
    if (msg.content) {
      parts.push({
        type: "text",
        text: msg.content,
      })
    }

    // (If you want to render historical tool calls in the UI later,
    // you would parse msg.tool_calls here and push them into the parts array)

    return {
      id: msg.id,
      role: msg.role as "user" | "assistant" | "system",
      parts,
    }
  })

  // 3. Fetch files from DB
  const dbFiles = await getProjectFiles(projectId)

  // 4. Format files for the WebContainer, or use the template if it's empty
  let initialFiles: Record<string, string> = {}
  let templateRuntimeConfig: ProjectTemplateRuntimeConfig | undefined =
    undefined
  let resolvedTemplateId = selectedTemplate.id

  if (dbFiles.length > 0) {
    dbFiles.forEach((file) => {
      initialFiles[file.file_path] = file.content
    })
  } else {
    try {
      initialFiles = await getTemplateFiles(selectedTemplate.id)
      templateRuntimeConfig = selectedTemplate.runtime
      resolvedTemplateId = selectedTemplate.id
    } catch (error) {
      console.error(
        `Failed to load template ${selectedTemplate.id}, falling back to default`,
        error
      )

      const fallbackTemplate = getProjectTemplateById()
      initialFiles = await getTemplateFiles(fallbackTemplate.id)
      templateRuntimeConfig = fallbackTemplate.runtime
      resolvedTemplateId = fallbackTemplate.id
    }

    initialFiles[TEMPLATE_RUNTIME_META_FILE] = createTemplateRuntimeMeta(
      resolvedTemplateId,
      templateRuntimeConfig
    )
  }

  // 5. Pass everything securely to your Client IDE
  return (
    <GenerationNew
      projectId={projectId}
      initialFiles={initialFiles}
      model={model}
      initialMessages={initialMessages}
      sessionId={activeSession.id}
      autoSubmit={autoSubmit === "true"}
      templateRuntimeConfig={templateRuntimeConfig}
    />
  )
}
