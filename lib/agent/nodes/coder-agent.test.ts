import { generateText } from "ai"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { createMockState } from "../test-utils"
import { coderAgentNode } from "./coder-agent"

vi.mock("ai", () => ({
  generateText: vi.fn(),
  tool: vi.fn((config) => config),
}))

describe("coderAgentNode", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("skips execution if there is no active task", async () => {
    const state = createMockState({
      tasks: [],
      currentTaskId: null,
    })

    const result = await coderAgentNode(state)

    expect(result.progressLog[0]).toContain("skipped: no active task")
    expect(generateText).not.toHaveBeenCalled()
  })

  it("creates files via createFile tool and marks task done", async () => {
    vi.mocked(generateText).mockImplementation(async (options: any) => {
      await options.tools.createFile.execute({
        path: "src/components/Button.tsx",
        content: "export const Button = () => <button />",
      })
      return { text: "Created button" } as never
    })

    const task = {
      id: "task_1",
      description: "Build button",
      fileToCreate: "src/components/Button.tsx",
      filesToRead: [],
      dependsOn: [],
      status: "pending" as const,
    }

    const state = createMockState({
      tasks: [task],
      currentTaskId: "task_1",
      vfsSnapshot: {},
    })

    const result = await coderAgentNode(state)

    expect(result.completedTasks?.task_1?.status).toBe("done")
    expect(result.vfsSnapshot?.["src/components/Button.tsx"]).toContain(
      "Button"
    )
    expect(result.progressLog).toContain("Writing src/components/Button.tsx...")
    expect(result.progressLog).toContain("Finished src/components/Button.tsx")
    expect(result.progressLog.join(" ")).toContain("1 file creation")
  })

  it("patches existing files via patchFile tool", async () => {
    vi.mocked(generateText).mockImplementation(async (options: any) => {
      await options.tools.patchFile.execute({
        path: "src/components/Button.tsx",
        unidiffPatch: [
          "--- a/src/components/Button.tsx",
          "+++ b/src/components/Button.tsx",
          "@@ -1,1 +1,1 @@",
          "-export const Button = () => <button>Old</button>",
          "+export const Button = () => <button>New</button>",
        ].join("\n"),
      })

      return { text: "Patched button" } as never
    })

    const task = {
      id: "task_patch",
      description: "Update button text",
      fileToCreate: "src/components/Button.tsx",
      filesToRead: ["src/components/Button.tsx"],
      dependsOn: [],
      status: "pending" as const,
    }

    const state = createMockState({
      tasks: [task],
      currentTaskId: "task_patch",
      vfsSnapshot: {
        "src/components/Button.tsx":
          "export const Button = () => <button>Old</button>",
      },
    })

    const result = await coderAgentNode(state)

    expect(result.completedTasks?.task_patch?.status).toBe("done")
    expect(result.vfsSnapshot?.["src/components/Button.tsx"]).toContain("New")
    expect(result.progressLog.join(" ")).toContain("1 modification")
  })

  it("marks task failed when tool execution throws", async () => {
    vi.mocked(generateText).mockImplementation(async (options: any) => {
      await options.tools.patchFile.execute({
        path: "src/components/Missing.tsx",
        unidiffPatch:
          "--- src/components/Missing.tsx\n+++ src/components/Missing.tsx\n@@\n-test\n+test2",
      })
      return { text: "unreachable" } as never
    })

    const task = {
      id: "task_fail",
      description: "Patch missing file",
      fileToCreate: "src/components/Missing.tsx",
      filesToRead: [],
      dependsOn: [],
      status: "pending" as const,
    }

    const state = createMockState({
      tasks: [task],
      currentTaskId: "task_fail",
      vfsSnapshot: {},
    })

    const result = await coderAgentNode(state)

    expect(result.completedTasks?.task_fail?.status).toBe("failed")
    expect(result.progressLog[0]).toBe(
      "Failed to write src/components/Missing.tsx"
    )
    expect(result.progressLog[1]).toContain("Cannot patch missing file")
  })

  it("rejects unsafe createFile paths and fails the task", async () => {
    vi.mocked(generateText).mockImplementation(async (options: any) => {
      await options.tools.createFile.execute({
        path: "../outside.ts",
        content: "export const pwned = true",
      })
      return { text: "unreachable" } as never
    })

    const task = {
      id: "task_unsafe",
      description: "Try unsafe write",
      fileToCreate: "src/safe.ts",
      filesToRead: [],
      dependsOn: [],
      status: "pending" as const,
    }

    const state = createMockState({
      tasks: [task],
      currentTaskId: "task_unsafe",
      vfsSnapshot: {},
    })

    const result = await coderAgentNode(state)

    expect(result.completedTasks?.task_unsafe?.status).toBe("failed")
    expect(result.progressLog?.[1]).toContain("Unsafe path segment")
  })

  // [U9] - both createFile and patchFile called in one run — progress log summary counts both correctly
  it("logs counts for both file creations and modifications when both occur", async () => {
    vi.mocked(generateText).mockImplementation(async (options: any) => {
      await options.tools.createFile.execute({
        path: "src/new.tsx",
        content: "new",
      })
      await options.tools.patchFile.execute({
        path: "src/existing.tsx",
        unidiffPatch:
          "--- src/existing.tsx\n+++ src/existing.tsx\n@@ -1,1 +1,1 @@\n-old\n+patched",
      })
      return { text: "did both" } as never
    })

    const state = createMockState({
      tasks: [
        {
          id: "t1",
          description: "do both",
          fileToCreate: "src/new.tsx",
          filesToRead: [],
          dependsOn: [],
          status: "pending",
        },
      ],
      currentTaskId: "t1",
      vfsSnapshot: { "src/existing.tsx": "old\n" },
    })

    const result = await coderAgentNode(state)
    const logLine = result.progressLog?.find((l) => l.startsWith("Made"))
    expect(logLine).toBe("Made 1 file creation(s) and 1 modification(s)")
  })

  // [U10] - filesToRead files are injected into system prompt
  it("injects filesToRead content into the system prompt", async () => {
    vi.mocked(generateText).mockResolvedValue({ text: "done" } as never)

    const state = createMockState({
      tasks: [
        {
          id: "t1",
          description: "read files",
          fileToCreate: "src/new.tsx",
          filesToRead: ["src/dep.ts"],
          dependsOn: [],
          status: "pending",
        },
      ],
      currentTaskId: "t1",
      vfsSnapshot: { "src/dep.ts": "export const dep = 1;" },
    })

    await coderAgentNode(state)

    expect(generateText).toHaveBeenCalledWith(
      expect.objectContaining({
        system: expect.stringContaining(
          "--- src/dep.ts ---\nexport const dep = 1;"
        ),
      })
    )
  })
})
