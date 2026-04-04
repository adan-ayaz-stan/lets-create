export type ProjectRuntimeCommand = {
  command: string
  args: string[]
}

export type ProjectTemplateRuntimeConfig = {
  install: ProjectRuntimeCommand
  dev: ProjectRuntimeCommand
}

export const TEMPLATE_RUNTIME_META_FILE = ".letscreate/template.json"

export const DEFAULT_PROJECT_RUNTIME_CONFIG: ProjectTemplateRuntimeConfig = {
  install: {
    command: "npm",
    args: ["install", "--no-progress"],
  },
  dev: {
    command: "npm",
    args: ["run", "dev"],
  },
}
