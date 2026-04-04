import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/lib/db/queries", () => ({
  appendProgress: vi.fn().mockResolvedValue({}),
  updateAgentRunStatus: vi.fn().mockResolvedValue(undefined),
  updateAgentTaskStatus: vi.fn().mockResolvedValue(undefined),
}))

vi.mock("./nodes/pm-agent", () => ({
  pmAgentNode: vi.fn(),
}))

vi.mock("./nodes/dispatcher", () => ({
  dispatcherNode: vi.fn(),
}))

vi.mock("./nodes/coder-agent", () => ({
  coderAgentNode: vi.fn(),
}))

vi.mock("./nodes/verifier", () => ({
  verifierNode: vi.fn(),
}))

vi.mock("./nodes/import-resolver", () => ({
  importResolverNode: vi.fn(),
}))

import {
  appendProgress,
  updateAgentRunStatus,
  updateAgentTaskStatus,
} from "@/lib/db/queries"
import { workflowGraph } from "./graph"
import { coderAgentNode } from "./nodes/coder-agent"
import { dispatcherNode } from "./nodes/dispatcher"
import { importResolverNode } from "./nodes/import-resolver"
import { pmAgentNode } from "./nodes/pm-agent"
import { verifierNode } from "./nodes/verifier"
import { createMockState } from "./test-utils"

describe("workflowGraph", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("runs pm -> dispatcher -> coder -> verifier success path", async () => {
    const task = {
      id: "t1",
      description: "Building the hero section",
      fileToCreate: "components/Hero.tsx",
      filesToRead: [],
      dependsOn: [],
      status: "pending" as const,
    }

    vi.mocked(pmAgentNode).mockResolvedValue({
      tasks: [task],
      taskDbIds: { t1: "db_t1" },
      progressLog: ["Planning complete"],
    } as never)

    vi.mocked(dispatcherNode)
      .mockResolvedValueOnce({
        currentTaskId: "t1",
        progressLog: ["Dispatching the first task"],
      } as never)
      .mockResolvedValueOnce({
        currentTaskId: null,
        progressLog: ["All tasks finished"],
      } as never)

    vi.mocked(coderAgentNode).mockResolvedValue({
      tasks: [{ ...task, status: "done", output: "Done" }],
      completedTasks: {
        t1: { ...task, status: "done", output: "Done" },
      },
      vfsSnapshot: {
        "components/Hero.tsx": "export const Hero = () => null",
      },
      progressLog: ["Writing components/Hero.tsx..."],
    } as never)

    vi.mocked(verifierNode).mockResolvedValue({
      buildResults: [{ success: true, errors: [], attempt: 1 }],
      progressLog: ["All checks passed."],
    } as never)

    const result = await workflowGraph.invoke(
      createMockState({
        agentRunId: "run_graph",
        tasks: [],
      })
    )

    expect(vi.mocked(pmAgentNode)).toHaveBeenCalledTimes(1)
    expect(vi.mocked(dispatcherNode)).toHaveBeenCalledTimes(2)
    expect(vi.mocked(coderAgentNode)).toHaveBeenCalledTimes(1)
    expect(vi.mocked(verifierNode)).toHaveBeenCalledTimes(1)
    expect(vi.mocked(importResolverNode)).not.toHaveBeenCalled()

    expect(result.buildResults.at(-1)?.success).toBe(true)

    expect(updateAgentRunStatus).toHaveBeenCalledWith("run_graph", "planning")
    expect(updateAgentRunStatus).toHaveBeenCalledWith("run_graph", "executing")
    expect(updateAgentRunStatus).toHaveBeenCalledWith("run_graph", "verifying")

    expect(updateAgentTaskStatus).toHaveBeenCalledWith("db_t1", "in_progress")
    expect(updateAgentTaskStatus).toHaveBeenCalledWith("db_t1", "done", {
      outputSummary: "Done",
      errorDetail: undefined,
    })

    const decoratedMessages = vi
      .mocked(appendProgress)
      .mock.calls.map((call) => (call[0] as { message: string }).message)
      .filter((message) => message.includes("task"))

    expect(decoratedMessages.some((m) => m.includes("task 1/1"))).toBe(true)
  })

  it("routes verifier failures with unresolved imports through importResolver", async () => {
    vi.mocked(pmAgentNode).mockResolvedValue({
      tasks: [],
      taskDbIds: {},
      progressLog: ["Planning with zero tasks"],
    } as never)

    vi.mocked(dispatcherNode).mockResolvedValue({
      currentTaskId: null,
      progressLog: ["No tasks to dispatch"],
    } as never)

    vi.mocked(verifierNode)
      .mockResolvedValueOnce({
        fixAttempts: 1,
        buildResults: [
          {
            success: false,
            errors: [
              {
                file: "src/App.tsx",
                message: "Cannot resolve local import './x'",
                code: "unresolved-import",
              },
            ],
            attempt: 1,
          },
        ],
        progressLog: ["Found issues, routing to fix agent."],
      } as never)
      .mockResolvedValueOnce({
        buildResults: [{ success: true, errors: [], attempt: 2 }],
        progressLog: ["All checks passed."],
      } as never)

    vi.mocked(importResolverNode).mockResolvedValue({
      vfsSnapshot: {
        "src/x.ts": "export default 1",
      },
      progressLog: ["Import resolution complete."],
    } as never)

    const result = await workflowGraph.invoke(
      createMockState({
        agentRunId: "run_import_fix",
        tasks: [],
      })
    )

    expect(vi.mocked(importResolverNode)).toHaveBeenCalledTimes(1)
    expect(vi.mocked(verifierNode)).toHaveBeenCalledTimes(2)
    expect(result.buildResults.at(-1)?.success).toBe(true)
    expect(updateAgentRunStatus).toHaveBeenCalledWith(
      "run_import_fix",
      "fixing"
    )
  })

  it("marks run as failed when a node throws", async () => {
    vi.mocked(pmAgentNode).mockRejectedValueOnce(new Error("pm node exploded"))

    await expect(
      workflowGraph.invoke(
        createMockState({
          agentRunId: "run_node_error",
          tasks: [],
        })
      )
    ).rejects.toThrow("pm node exploded")

    expect(updateAgentRunStatus).toHaveBeenCalledWith(
      "run_node_error",
      "failed"
    )
  })

  // [U12] verifier fails twice non-import -> END
  // [U13] fixAttempts >= 3 routes to END
  it("routes to END when fixAttempts >= 3 (verifier fails twice with non-import)", async () => {
    vi.mocked(pmAgentNode).mockResolvedValue({
      tasks: [],
      taskDbIds: {},
      progressLog: [],
    } as never)

    vi.mocked(dispatcherNode).mockResolvedValue({
      currentTaskId: null,
      progressLog: [],
    } as never)

    // First attempt yields failure (attempt 1)
    vi.mocked(verifierNode)
      .mockResolvedValueOnce({
        fixAttempts: 1,
        buildResults: [
          {
            success: false,
            errors: [{ file: "x.ts", message: "fail", code: "err" }],
            attempt: 1,
          },
        ],
        progressLog: [],
      } as never)
      // Second attempt yields failure (attempt 2)
      .mockResolvedValueOnce({
        fixAttempts: 2,
        buildResults: [
          {
            success: false,
            errors: [{ file: "x.ts", message: "fail", code: "err" }],
            attempt: 2,
          },
        ],
        progressLog: [],
      } as never)
      // Third attempt yields failure (attempt 3) -> routes to END
      .mockResolvedValueOnce({
        fixAttempts: 3,
        buildResults: [
          {
            success: false,
            errors: [{ file: "x.ts", message: "fail", code: "err" }],
            attempt: 3,
          },
        ],
        progressLog: [],
      } as never)

    const result = await workflowGraph.invoke(
      createMockState({
        agentRunId: "run_u12",
        // Note: graph starts with fixAttempts: 0 by default in AgentState
      })
    )

    // Should stop after 3 failed verifier attempts (which means it retried twice)
    expect(vi.mocked(verifierNode)).toHaveBeenCalledTimes(3)
    expect(result.fixAttempts).toBe(3)
    expect(result.buildResults.at(-1)?.success).toBe(false)
  })

  // [U14] taskDbIds map persists across nodes
  it("uses persisted taskDbIds for downstream task status updates", async () => {
    vi.mocked(pmAgentNode).mockResolvedValue({
      tasks: [
        {
          id: "t1",
          status: "pending",
          description: "test",
          fileToCreate: "src/t1.ts",
          filesToRead: [],
          dependsOn: [],
        },
      ],
      taskDbIds: { t1: "db_t1_persists" },
      progressLog: [],
    } as never)

    vi.mocked(dispatcherNode)
      .mockResolvedValueOnce({
        currentTaskId: "t1",
        progressLog: [],
      } as never)
      .mockResolvedValueOnce({
        currentTaskId: null,
        progressLog: [],
      } as never)

    vi.mocked(coderAgentNode).mockResolvedValue({
      tasks: [
        {
          id: "t1",
          status: "done",
          description: "test",
          fileToCreate: "src/t1.ts",
          filesToRead: [],
          dependsOn: [],
          output: "ok",
        },
      ],
      completedTasks: {
        t1: {
          id: "t1",
          status: "done",
          description: "test",
          fileToCreate: "src/t1.ts",
          filesToRead: [],
          dependsOn: [],
          output: "ok",
        },
      },
      vfsSnapshot: {
        "src/t1.ts": "export const t1 = true",
      },
      progressLog: [],
    } as never)

    vi.mocked(verifierNode).mockResolvedValue({
      buildResults: [{ success: true, errors: [], attempt: 1 }],
      progressLog: [],
    } as never)

    const result = await workflowGraph.invoke(
      createMockState({
        agentRunId: "run_u14",
        tasks: [],
      })
    )

    expect(result.taskDbIds).toEqual({ t1: "db_t1_persists" })
    expect(updateAgentTaskStatus).toHaveBeenCalledWith(
      "db_t1_persists",
      "in_progress"
    )
    expect(updateAgentTaskStatus).toHaveBeenCalledWith(
      "db_t1_persists",
      "done",
      {
        outputSummary: "ok",
        errorDetail: undefined,
      }
    )
  })
})
