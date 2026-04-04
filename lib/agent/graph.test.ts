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
})
