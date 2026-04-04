import { createAgentTasks } from "@/lib/db/queries"
import { generateObject } from "ai"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { createMockState } from "../test-utils"
import { pmAgentNode } from "./pm-agent"

vi.mock("ai", () => ({
  generateObject: vi.fn(),
}))

vi.mock("@/lib/db/queries", () => ({
  createAgentTasks: vi.fn(),
}))

describe("pmAgentNode", () => {
  beforeEach(() => {
    vi.clearAllMocks()

    vi.mocked(generateObject).mockResolvedValue({
      object: {
        tasks: [
          {
            id: "task_1",
            description: "Building the hero section component",
            fileToCreate: "components/Hero.tsx",
            filesToRead: ["components/layout.tsx"],
            dependsOn: [],
            blockTemplate: undefined,
            status: "pending",
          },
          {
            id: "task_2",
            description: "Adding the pricing table styles",
            fileToCreate: "components/Pricing.tsx",
            filesToRead: ["components/Hero.tsx"],
            dependsOn: ["task_1"],
            blockTemplate: undefined,
            status: "pending",
          },
        ],
      },
    } as never)

    vi.mocked(createAgentTasks).mockResolvedValue([
      { id: "db_task_1" },
      { id: "db_task_2" },
    ] as never)
  })

  it("creates DB tasks and maps graph IDs to DB IDs", async () => {
    const initialState = createMockState({
      userPrompt: "Build marketing page",
      agentRunId: "run_1",
    })

    const result = await pmAgentNode(initialState)

    expect(result.tasks).toHaveLength(2)
    expect(createAgentTasks).toHaveBeenCalledWith([
      expect.objectContaining({
        agentRunId: "run_1",
        description: "Building the hero section component",
        targetFile: "components/Hero.tsx",
        executionLayer: 0,
      }),
      expect.objectContaining({
        agentRunId: "run_1",
        description: "Adding the pricing table styles",
        targetFile: "components/Pricing.tsx",
        executionLayer: 1,
      }),
    ])
    expect(result.taskDbIds).toEqual({
      task_1: "db_task_1",
      task_2: "db_task_2",
    })
    expect(result.progressLog).toContain(
      "Planning phase complete. Created 2 task(s) to execute."
    )
    expect(result.progressLog[1]).toContain("Task 1/2")
    expect(result.progressLog[2]).toContain("Task 2/2")
  })

  it("skips DB task creation when agentRunId is null", async () => {
    const initialState = createMockState({
      userPrompt: "Plan tasks only",
      agentRunId: null,
    })

    const result = await pmAgentNode(initialState)

    expect(createAgentTasks).not.toHaveBeenCalled()
    expect(result.taskDbIds).toEqual({})
    expect(result.tasks.map((t) => t.id)).toEqual(["task_1", "task_2"])
  })
})
