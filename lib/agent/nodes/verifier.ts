import ts from "typescript"
import { AgentState } from "../state"

const SOURCE_FILE_PATTERN = /\.(ts|tsx|js|jsx)$/i

function formatDiagnosticMessage(diagnostic: ts.Diagnostic) {
  return ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n")
}

function verifySourceFile(path: string, sourceText: string) {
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
    }
  })
}

export async function verifierNode(state: typeof AgentState.State) {
  const failedTask = state.tasks.find((task) => task.status === "failed")

  if (failedTask) {
    return {
      fixAttempts: 1,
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
      progressLog: ["Build verification failed. Routing to fix planning."],
    }
  }

  const unfinishedTasks = state.tasks.filter(
    (task) => task.status !== "done" && task.status !== "failed"
  )

  if (unfinishedTasks.length > 0) {
    return {
      fixAttempts: 1,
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
      progressLog: ["Build verification failed: unfinished tasks remain."],
    }
  }

  const diagnostics = Object.entries(state.vfsSnapshot)
    .filter(([path]) => SOURCE_FILE_PATTERN.test(path))
    .flatMap(([path, content]) => verifySourceFile(path, content))

  if (diagnostics.length > 0) {
    return {
      fixAttempts: 1,
      buildResults: [
        {
          success: false,
          errors: diagnostics,
          attempt: state.fixAttempts + 1,
        },
      ],
      progressLog: [
        `Build verification failed with ${diagnostics.length} diagnostic(s).`,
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
    progressLog: ["Build verification passed."],
  }
}
