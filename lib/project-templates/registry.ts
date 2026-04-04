import {
  DEFAULT_PROJECT_RUNTIME_CONFIG,
  type ProjectTemplateRuntimeConfig,
} from "./types"

export type ProjectTemplateSource = "inline" | "directory"

export type ProjectTemplateId = "react-vite" | "vite-bun-react-starter"

export type ProjectTemplateDefinition = {
  id: ProjectTemplateId
  name: string
  description: string
  source: ProjectTemplateSource
  directoryName?: string
  runtime: ProjectTemplateRuntimeConfig
}

const npmRuntime: ProjectTemplateRuntimeConfig = {
  install: { ...DEFAULT_PROJECT_RUNTIME_CONFIG.install },
  dev: { ...DEFAULT_PROJECT_RUNTIME_CONFIG.dev },
}

export const DEFAULT_PROJECT_TEMPLATE_ID: ProjectTemplateId = "react-vite"

export const PROJECT_TEMPLATES: ProjectTemplateDefinition[] = [
  {
    id: "react-vite",
    name: "React + Vite",
    description: "Lean React starter used today in the default workspace.",
    source: "inline",
    runtime: npmRuntime,
  },
  {
    id: "vite-bun-react-starter",
    name: "Vite Bun React Starter",
    description: "Full starter from project_templates/vite-bun-react-starter.",
    source: "directory",
    directoryName: "vite-bun-react-starter",
    runtime: npmRuntime,
  },
]

export function isProjectTemplateId(value: string): value is ProjectTemplateId {
  return PROJECT_TEMPLATES.some((template) => template.id === value)
}

export function getProjectTemplateById(
  templateId?: string | null
): ProjectTemplateDefinition {
  if (!templateId) {
    return (
      PROJECT_TEMPLATES.find(
        (template) => template.id === DEFAULT_PROJECT_TEMPLATE_ID
      ) || PROJECT_TEMPLATES[0]
    )
  }

  return (
    PROJECT_TEMPLATES.find((template) => template.id === templateId) ||
    PROJECT_TEMPLATES.find(
      (template) => template.id === DEFAULT_PROJECT_TEMPLATE_ID
    ) ||
    PROJECT_TEMPLATES[0]
  )
}

export function getProjectTemplateOptions() {
  return PROJECT_TEMPLATES.map((template) => ({
    id: template.id,
    name: template.name,
    description: template.description,
  }))
}
