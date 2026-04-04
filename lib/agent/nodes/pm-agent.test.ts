import { createAgentTasks, setAgentTaskDependencies } from "@/lib/db/queries"
import { generateObject } from "ai"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { createMockState } from "../test-utils"
import { pmAgentNode } from "./pm-agent"

vi.mock("ai", () => ({
  generateObject: vi.fn(),
}))

vi.mock("@/lib/db/queries", () => ({
  createAgentTasks: vi.fn(),
  setAgentTaskDependencies: vi.fn(),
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
    vi.mocked(setAgentTaskDependencies).mockResolvedValue(undefined)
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
    expect(setAgentTaskDependencies).toHaveBeenCalledWith([
      {
        taskId: "db_task_1",
        dependsOnTaskIds: [],
      },
      {
        taskId: "db_task_2",
        dependsOnTaskIds: ["db_task_1"],
      },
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
    expect(setAgentTaskDependencies).not.toHaveBeenCalled()
    expect(result.taskDbIds).toEqual({})
    expect(result.tasks.map((t) => t.id)).toEqual(["task_1", "task_2"])
  })

  // [U7] - 3-level deep dependency chain layered correctly
  it("calculates executionLayer by dependency depth (not array index)", async () => {
    vi.mocked(generateObject).mockResolvedValueOnce({
      object: {
        tasks: [
          // Intentionally out of order to prove layers come from graph depth.
          {
            id: "t3",
            description: "L2",
            fileToCreate: "3.ts",
            filesToRead: [],
            dependsOn: ["t2"],
            status: "pending",
          },
          {
            id: "t1",
            description: "L0",
            fileToCreate: "1.ts",
            filesToRead: [],
            dependsOn: [],
            status: "pending",
          },
          {
            id: "t2",
            description: "L1",
            fileToCreate: "2.ts",
            filesToRead: [],
            dependsOn: ["t1"],
            status: "pending",
          },
        ],
      },
    } as never)

    vi.mocked(createAgentTasks).mockResolvedValue([
      { id: "db1" },
      { id: "db2" },
      { id: "db3" },
    ] as never)

    const initialState = createMockState({ agentRunId: "run_1" })
    await pmAgentNode(initialState)

    expect(createAgentTasks).toHaveBeenCalledWith([
      expect.objectContaining({ targetFile: "3.ts", executionLayer: 2 }),
      expect.objectContaining({ targetFile: "1.ts", executionLayer: 0 }),
      expect.objectContaining({ targetFile: "2.ts", executionLayer: 1 }),
    ])
    expect(setAgentTaskDependencies).toHaveBeenCalled()
  })

  // [U8] - empty task list skips createAgentTasks
  it("handles an empty task list gracefully", async () => {
    vi.mocked(generateObject).mockResolvedValueOnce({
      object: { tasks: [] },
    } as never)

    const initialState = createMockState({ agentRunId: "run_1" })
    const result = await pmAgentNode(initialState)

    expect(createAgentTasks).not.toHaveBeenCalled()
    expect(setAgentTaskDependencies).not.toHaveBeenCalled()
    expect(result.tasks).toEqual([])
    expect(result.taskDbIds).toEqual({})
    expect(result.progressLog[0]).toContain("Created 0 task(s)")
  })

  it("includes recent verifier failures in the planner system prompt", async () => {
    const initialState = createMockState({
      agentRunId: null,
      buildResults: [
        {
          success: false,
          attempt: 2,
          errors: [
            {
              file: "src/App.tsx",
              line: 3,
              message: "Cannot resolve import './Button'",
              code: "unresolved-import",
            },
          ],
        },
      ],
    })

    await pmAgentNode(initialState)

    expect(generateObject).toHaveBeenCalledWith(
      expect.objectContaining({
        system: expect.stringContaining(
          "src/App.tsx:3 Cannot resolve import './Button'"
        ),
      })
    )
  })
})
