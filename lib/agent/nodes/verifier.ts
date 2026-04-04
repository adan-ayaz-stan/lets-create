// lib/agent/nodes/verifier.ts
import ts from "typescript"
import { AgentState } from "../state"

const SOURCE_FILE_PATTERN = /\.(ts|tsx|js|jsx)$/i
const RESOLVABLE_EXTENSIONS = [
  "",
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
  ".json",
]

function formatDiagnosticMessage(diagnostic: ts.Diagnostic) {
  return ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n")
}

function verifySourceFile(path: string, sourceText: string) {
  // We intentionally use transpileModule for fast per-file validation.
  // This catches syntax/local diagnostics but does not perform full cross-file
  // type-checking like ts.createProgram.
  const result = ts.transpileModule(sourceText, {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ESNext,
      jsx: ts.JsxEmit.Preserve,
      strict: true,
      noEmit: true,
    },
    reportDiagnostics: true,
    fileName: path,
  })

  return (result.diagnostics || []).map((diagnostic) => {
    const message = formatDiagnosticMessage(diagnostic)
    const line =
      diagnostic.file && typeof diagnostic.start === "number"
        ? diagnostic.file.getLineAndCharacterOfPosition(diagnostic.start).line +
          1
        : undefined

    return {
      file: path,
      line,
      message,
      code: "transpile-diagnostic",
    }
  })
}

function normalizePath(path: string): string {
  return path.replace(/\\/g, "/").replace(/^\.\//, "")
}

function dirname(path: string): string {
  const normalized = normalizePath(path)
  const index = normalized.lastIndexOf("/")
  return index >= 0 ? normalized.slice(0, index) : ""
}

function joinPath(base: string, relative: string): string {
  const input = `${base}/${relative}`
  const parts = normalizePath(input).split("/")
  const stack: string[] = []

  for (const part of parts) {
    if (!part || part === ".") continue
    if (part === "..") {
      stack.pop()
      continue
    }
    stack.push(part)
  }

  return stack.join("/")
}

function resolveImportCandidates(
  fromFile: string,
  specifier: string
): string[] {
  let basePath: string | null = null

  if (specifier.startsWith("./") || specifier.startsWith("../")) {
    basePath = joinPath(dirname(fromFile), specifier)
  } else if (specifier.startsWith("@/")) {
    basePath = joinPath("src", specifier.slice(2))
  } else if (specifier.startsWith("/")) {
    basePath = normalizePath(specifier.slice(1))
  }

  if (!basePath) return []

  const candidates: string[] = []
  for (const extension of RESOLVABLE_EXTENSIONS) {
    candidates.push(`${basePath}${extension}`)
  }
  for (const extension of RESOLVABLE_EXTENSIONS.slice(1)) {
    candidates.push(`${basePath}/index${extension}`)
  }

  return candidates.map(normalizePath)
}

function extractModuleSpecifiers(sourceFile: ts.SourceFile) {
  const specifiers: Array<{ value: string; line?: number }> = []

  const visit = (node: ts.Node) => {
    if (
      ts.isImportDeclaration(node) &&
      ts.isStringLiteral(node.moduleSpecifier)
    ) {
      const { line } = sourceFile.getLineAndCharacterOfPosition(
        node.moduleSpecifier.getStart(sourceFile)
      )
      specifiers.push({ value: node.moduleSpecifier.text, line: line + 1 })
    }

    if (
      ts.isExportDeclaration(node) &&
      node.moduleSpecifier &&
      ts.isStringLiteral(node.moduleSpecifier)
    ) {
      const { line } = sourceFile.getLineAndCharacterOfPosition(
        node.moduleSpecifier.getStart(sourceFile)
      )
      specifiers.push({ value: node.moduleSpecifier.text, line: line + 1 })
    }

    if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      node.arguments.length > 0 &&
      ts.isStringLiteral(node.arguments[0])
    ) {
      const { line } = sourceFile.getLineAndCharacterOfPosition(
        node.arguments[0].getStart(sourceFile)
      )
      specifiers.push({ value: node.arguments[0].text, line: line + 1 })
    }

    ts.forEachChild(node, visit)
  }

  ts.forEachChild(sourceFile, visit)
  return specifiers
}

function verifyImports(
  path: string,
  sourceText: string,
  snapshot: Record<string, string>
) {
  const sourceFile = ts.createSourceFile(
    path,
    sourceText,
    ts.ScriptTarget.ES2022,
    true,
    ts.ScriptKind.TSX
  )

  return extractModuleSpecifiers(sourceFile).flatMap((specifier) => {
    const candidates = resolveImportCandidates(path, specifier.value)

    if (candidates.length === 0) {
      // Heuristic: bare PascalCase imports are likely unresolved local files.
      if (/^[A-Z][A-Za-z0-9_\-]*$/.test(specifier.value)) {
        return [
          {
            file: path,
            line: specifier.line,
            message: `Cannot resolve import '${specifier.value}'. Use a relative path or create the target file.`,
            code: "unresolved-import",
            importSpecifier: specifier.value,
          },
        ]
      }
      return []
    }

    const exists = candidates.some((candidate) => candidate in snapshot)
    if (exists) return []

    return [
      {
        file: path,
        line: specifier.line,
        message: `Cannot resolve local import '${specifier.value}'. Checked: ${candidates.slice(0, 4).join(", ")}${candidates.length > 4 ? ", ..." : ""}`,
        code: "unresolved-import",
        importSpecifier: specifier.value,
      },
    ]
  })
}

export async function verifierNode(state: typeof AgentState.State) {
  const failedTask = state.tasks.find((task) => task.status === "failed")

  if (failedTask) {
    return {
      fixAttempts: state.fixAttempts + 1,
      buildResults: [
        {
          success: false,
          errors: [
            {
              file: failedTask.fileToCreate,
              message:
                failedTask.output || "Task failed during coder execution",
            },
          ],
          attempt: state.fixAttempts + 1,
        },
      ],
      progressLog: ["Verification halted: a task failed during execution."],
    }
  }

  const unfinishedTasks = state.tasks.filter(
    (task) => task.status !== "done" && task.status !== "failed"
  )

  if (unfinishedTasks.length > 0) {
    return {
      fixAttempts: state.fixAttempts + 1,
      buildResults: [
        {
          success: false,
          errors: unfinishedTasks.map((task) => ({
            file: task.fileToCreate,
            message: `Task was not completed before verification: ${task.description}`,
          })),
          attempt: state.fixAttempts + 1,
        },
      ],
      progressLog: [
        `Verification halted: ${unfinishedTasks.length} task(s) remain unfinished.`,
      ],
    }
  }

  const sourceFiles = Object.entries(state.vfsSnapshot).filter(([path]) =>
    SOURCE_FILE_PATTERN.test(path)
  )

  const diagnostics = sourceFiles.flatMap(([path, content]) => [
    ...verifySourceFile(path, content),
    ...verifyImports(path, content, state.vfsSnapshot),
  ])

  if (diagnostics.length > 0) {
    return {
      fixAttempts: state.fixAttempts + 1,
      buildResults: [
        {
          success: false,
          errors: diagnostics,
          attempt: state.fixAttempts + 1,
        },
      ],
      progressLog: [
        `Verifying ${sourceFiles.length} source files...`,
        `Found ${diagnostics.length} issue(s)—routing for fixes.`,
      ],
    }
  }

  return {
    buildResults: [
      {
        success: true,
        errors: [],
        attempt: state.fixAttempts + 1,
      },
    ],
    progressLog: [
      `Verified ${sourceFiles.length} source files. All checks passed.`,
    ],
  }
}
