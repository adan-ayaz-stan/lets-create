// lib/agent/nodes/import-resolver.ts
import { appConfig } from "@/config/app.config"
import { normalizeAndValidateVfsPath } from "@/lib/agent/path-safety"
import { withExponentialBackoff } from "@/lib/agent/retry-utils"
import { getModel } from "@/lib/ai"
import { applyAIPatch } from "@/lib/patch-utils"
import { generateText, tool } from "ai"
import { z } from "zod"
import { AgentState } from "../state"

function extractMissingImportSpecifiers(
  errors: Array<{ message: string; importSpecifier?: string }>
) {
  const specifiers = new Set<string>()
  for (const error of errors) {
    if (error.importSpecifier) {
      specifiers.add(error.importSpecifier)
      continue
    }

    const match = error.message.match(/'([^']+)'/)
    if (match?.[1]) {
      specifiers.add(match[1])
    }
  }
  return [...specifiers]
}

export async function importResolverNode(state: typeof AgentState.State) {
  const latestBuildResult = state.buildResults[state.buildResults.length - 1]
  const unresolvedImportErrors = (latestBuildResult?.errors || []).filter(
    (error) => error.code === "unresolved-import"
  )

  if (!latestBuildResult || unresolvedImportErrors.length === 0) {
    return {
      progressLog: [
        "Skipping import resolution—no unresolved imports detected.",
      ],
    }
  }

  const filesToFix = [
    ...new Set(unresolvedImportErrors.map((error) => error.file)),
  ]
  const missingSpecifiers = extractMissingImportSpecifiers(
    unresolvedImportErrors
  )

  const scopedContext = filesToFix
    .map(
      (path) =>
        `--- ${path} ---\n${state.vfsSnapshot[path] || "// File not found"}`
    )
    .join("\n\n")

  const nextSnapshot: Record<string, string> = { ...state.vfsSnapshot }
  const toolActions: string[] = []
  const retryLog: string[] = []

  try {
    const { text } = await withExponentialBackoff(
      () =>
        generateText({
          model: getModel(appConfig.ai.defaultModel),
          maxRetries: 0,
          system: `You are fixing unresolved local imports in an existing codebase.

Errors:\n${unresolvedImportErrors
            .map(
              (error) =>
                `${error.file}${error.line ? `:${error.line}` : ""} - ${error.message}`
            )
            .join("\n")}

Likely missing specifiers: ${missingSpecifiers.join(", ") || "none"}

Rules:
- Prefer patching import paths in existing files to valid local files.
- If the imported module is truly missing and clearly implied by context, create a minimal valid file.
- Keep changes surgical and minimal.
- Use tools only (createFile / patchFile).`,
          prompt: `Fix unresolved imports in these files:\n${filesToFix.join("\n")}\n\nContext:\n${scopedContext}`,
          tools: {
            createFile: tool({
              description: "Create a file in the VFS snapshot",
              inputSchema: z.object({
                path: z.string(),
                content: z.string(),
              }),
              execute: async ({ path, content }) => {
                const safePath = normalizeAndValidateVfsPath(path)
                nextSnapshot[safePath] = content
                toolActions.push(`createFile:${safePath}`)
                return { success: true, path: safePath }
              },
            }),
            patchFile: tool({
              description: "Patch a file using a strict unified diff",
              inputSchema: z.object({
                path: z.string(),
                unidiffPatch: z.string(),
              }),
              execute: async ({ path, unidiffPatch }) => {
                const safePath = normalizeAndValidateVfsPath(path)
                const originalContent = nextSnapshot[safePath]
                if (typeof originalContent !== "string") {
                  throw new Error(`Cannot patch missing file: ${safePath}`)
                }

                const patchedContent = applyAIPatch(
                  originalContent,
                  unidiffPatch
                )
                nextSnapshot[safePath] = patchedContent
                toolActions.push(`patchFile:${safePath}`)

                return { success: true, path: safePath }
              },
            }),
          },
        }),
      {
        maxAttempts: 2,
        onRetry: (attempt, error, nextDelayMs) => {
          const message = error instanceof Error ? error.message : String(error)
          retryLog.push(
            `Import resolver retry ${attempt}/2 after model error: ${message}. Retrying in ${nextDelayMs}ms.`
          )
        },
      }
    )

    return {
      vfsSnapshot: nextSnapshot,
      progressLog: [
        ...retryLog,
        `Resolving ${filesToFix.length} file(s) with broken imports...`,
        ...(toolActions.length > 0
          ? [
              `Made ${toolActions.length} changes across ${filesToFix.length} file(s)`,
            ]
          : ["Import resolution complete with no changes needed."]),
      ],
    }
  } catch (error) {
    const errorMessage =
      error instanceof Error
        ? error.message
        : "Unknown import resolver execution error"

    return {
      progressLog: [`Failed to resolve imports: ${errorMessage}`],
    }
  }
}
