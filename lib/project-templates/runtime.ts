import {
  DEFAULT_PROJECT_RUNTIME_CONFIG,
  TEMPLATE_RUNTIME_META_FILE,
  type ProjectRuntimeCommand,
  type ProjectTemplateRuntimeConfig,
} from "./types"

function cloneRuntimeConfig(
  config: ProjectTemplateRuntimeConfig
): ProjectTemplateRuntimeConfig {
  return {
    install: {
      command: config.install.command,
      args: [...config.install.args],
    },
    dev: {
      command: config.dev.command,
      args: [...config.dev.args],
    },
  }
}

function isValidRuntimeCommand(
  command: unknown
): command is ProjectRuntimeCommand {
  if (!command || typeof command !== "object") return false

  const candidate = command as { command?: unknown; args?: unknown }

  return (
    typeof candidate.command === "string" &&
    candidate.command.trim().length > 0 &&
    Array.isArray(candidate.args) &&
    candidate.args.every((arg) => typeof arg === "string")
  )
}

export function parseRuntimeConfigFromMetaFile(
  metaFileContent?: string
): ProjectTemplateRuntimeConfig | null {
  if (!metaFileContent) return null

  try {
    const parsed = JSON.parse(metaFileContent) as {
      runtime?: unknown
    }

    const runtime = parsed.runtime
    if (!runtime || typeof runtime !== "object") {
      return null
    }

    const runtimeCandidate = runtime as {
      install?: unknown
      dev?: unknown
    }

    if (
      !isValidRuntimeCommand(runtimeCandidate.install) ||
      !isValidRuntimeCommand(runtimeCandidate.dev)
    ) {
      return null
    }

    return {
      install: {
        command: runtimeCandidate.install.command,
        args: runtimeCandidate.install.args,
      },
      dev: {
        command: runtimeCandidate.dev.command,
        args: runtimeCandidate.dev.args,
      },
    }
  } catch {
    return null
  }
}

export function createTemplateRuntimeMeta(
  templateId: string,
  runtime: ProjectTemplateRuntimeConfig
): string {
  return JSON.stringify(
    {
      templateId,
      runtime: cloneRuntimeConfig(runtime),
    },
    null,
    2
  )
}

export function resolveProjectRuntimeConfig(
  initialFiles: Record<string, string>,
  fallback?: ProjectTemplateRuntimeConfig
): ProjectTemplateRuntimeConfig {
  const parsed = parseRuntimeConfigFromMetaFile(
    initialFiles[TEMPLATE_RUNTIME_META_FILE]
  )

  if (parsed) {
    return parsed
  }

  return cloneRuntimeConfig(fallback || DEFAULT_PROJECT_RUNTIME_CONFIG)
}
