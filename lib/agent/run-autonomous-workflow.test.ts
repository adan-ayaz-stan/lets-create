import {
  appendProgress,
  createAgentRun,
  createBuildResult,
  deleteProjectFile,
  getProjectFiles,
  updateAgentRunStatus,
  upsertProjectFiles,
} from "@/lib/db/queries"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { workflowGraph } from "./graph"
import {
  createWorkflowRun,
  runAutonomousWorkflow,
} from "./run-autonomous-workflow"

vi.mock("./retry-utils", () => ({
  withExponentialBackoff: vi.fn(async (action: () => Promise<unknown>) =>
    action()
  ),
}))

vi.mock("@/lib/db/queries", () => ({
  createAgentRun: vi.fn(),
  updateAgentRunStatus: vi.fn(),
  appendProgress: vi.fn(),
  getProjectFiles: vi.fn(),
  createBuildResult: vi.fn(),
  upsertProjectFiles: vi.fn(),
  deleteProjectFile: vi.fn(),
}))

vi.mock("./graph", () => ({
  workflowGraph: {
    invoke: vi.fn(),
  },
}))

describe("run-autonomous-workflow", () => {
  beforeEach(() => {
    vi.clearAllMocks()

    vi.mocked(createAgentRun).mockResolvedValue({ id: "run-created" } as never)
    vi.mocked(updateAgentRunStatus).mockResolvedValue(undefined)
    vi.mocked(appendProgress).mockResolvedValue({} as never)
    vi.mocked(getProjectFiles).mockResolvedValue([
      { file_path: "src/a.ts", content: "export const a = 1" },
      { file_path: "src/b.ts", content: "export const b = 2" },
    ] as never)
    vi.mocked(createBuildResult).mockResolvedValue({} as never)
    vi.mocked(upsertProjectFiles).mockResolvedValue(undefined)
    vi.mocked(deleteProjectFile).mockResolvedValue(undefined)
    vi.mocked(workflowGraph.invoke).mockResolvedValue({
      vfsSnapshot: {
        "src/a.ts": "export const a = 42",
        "src/c.ts": "export const c = 3",
      },
      buildResults: [{ success: true, errors: [], attempt: 1 }],
      fixAttempts: 0,
      progressLog: ["Mock step finished"],
    } as never)
  })

  it("creates a workflow run and returns runId", async () => {
    const result = await createWorkflowRun({
      projectId: "proj_1",
      sessionId: "sess_1",
      userId: "user_1",
      userPrompt: "Build landing page",
    })

    expect(createAgentRun).toHaveBeenCalledWith({
      projectId: "proj_1",
      chatSessionId: "sess_1",
      userId: "user_1",
      userPrompt: "Build landing page",
    })
    expect(result).toEqual({ runId: "run-created" })
  })

  it("persists changed and deleted files on success", async () => {
    const result = await runAutonomousWorkflow({
      projectId: "proj_123",
      sessionId: "sess_123",
      userId: "user_123",
      userPrompt: "Refactor dashboard",
      runId: "run_123",
    })

    expect(result.success).toBe(true)
    expect(result.changedFiles).toEqual(["src/a.ts", "src/c.ts"])
    expect(result.deletedFiles).toEqual(["src/b.ts"])

    expect(upsertProjectFiles).toHaveBeenCalledWith("proj_123", {
      "src/a.ts": "export const a = 42",
      "src/c.ts": "export const c = 3",
    })
    expect(deleteProjectFile).toHaveBeenCalledWith("proj_123", "src/b.ts")
    expect(updateAgentRunStatus).toHaveBeenCalledWith("run_123", "planning")
    expect(updateAgentRunStatus).toHaveBeenCalledWith("run_123", "completed", {
      errorSummary: undefined,
      fixAttempts: 0,
    })
    expect(createBuildResult).toHaveBeenCalledWith(
      expect.objectContaining({
        agentRunId: "run_123",
        success: true,
      })
    )
  })

  it("does not write files when graph snapshot is unchanged", async () => {
    vi.mocked(workflowGraph.invoke).mockResolvedValue({
      vfsSnapshot: {
        "src/a.ts": "export const a = 1",
        "src/b.ts": "export const b = 2",
      },
      buildResults: [{ success: true, errors: [], attempt: 1 }],
      fixAttempts: 0,
      progressLog: [],
    } as never)

    const result = await runAutonomousWorkflow({
      projectId: "proj_same",
      sessionId: "sess_same",
      userId: "user_same",
      userPrompt: "No-op request",
      runId: "run_same",
    })

    expect(result.changedFiles).toEqual([])
    expect(result.deletedFiles).toEqual([])
    expect(upsertProjectFiles).not.toHaveBeenCalled()
    expect(deleteProjectFile).not.toHaveBeenCalled()
  })

  it("marks run failed when graph execution throws", async () => {
    vi.mocked(workflowGraph.invoke).mockRejectedValue(
      new Error("model timeout")
    )

    const result = await runAutonomousWorkflow({
      projectId: "proj_fail",
      sessionId: "sess_fail",
      userId: "user_fail",
      userPrompt: "Trigger failure",
      runId: "run_fail",
    })

    expect(result.success).toBe(false)
    expect(result.summary).toContain("model timeout")
    expect(updateAgentRunStatus).toHaveBeenCalledWith("run_fail", "failed", {
      errorSummary: "model timeout",
      fixAttempts: 0,
    })
    expect(appendProgress).toHaveBeenCalledWith(
      expect.objectContaining({
        agentRunId: "run_fail",
        level: "error",
      })
    )
  })

  it("handles top-level crash path and still returns a failed result", async () => {
    vi.mocked(updateAgentRunStatus)
      .mockRejectedValueOnce(new Error("status service down"))
      .mockResolvedValueOnce(undefined)

    const result = await runAutonomousWorkflow({
      projectId: "proj_crash",
      sessionId: "sess_crash",
      userId: "user_crash",
      userPrompt: "Crash before start",
      runId: "run_crash",
    })

    expect(result.success).toBe(false)
    expect(result.progressLog[0]).toContain("Workflow crashed")
    expect(updateAgentRunStatus).toHaveBeenLastCalledWith(
      "run_crash",
      "failed",
      {
        errorSummary: "status service down",
      }
    )
  })

  it("includes secondary crash-handling failures in progressLog", async () => {
    vi.mocked(updateAgentRunStatus)
      .mockRejectedValueOnce(new Error("status service down"))
      .mockRejectedValueOnce(new Error("status update failed again"))

    vi.mocked(appendProgress).mockRejectedValueOnce(
      new Error("progress append failed")
    )

    const result = await runAutonomousWorkflow({
      projectId: "proj_crash_2",
      sessionId: "sess_crash_2",
      userId: "user_crash_2",
      userPrompt: "Crash with secondary failures",
      runId: "run_crash_2",
    })

    expect(result.success).toBe(false)
    expect(result.progressLog.join(" ")).toContain(
      "Secondary failure while updating run status"
    )
    expect(result.progressLog.join(" ")).toContain(
      "Secondary failure while appending crash progress"
    )
  })

  // [U15] - getProjectFiles throws handles gracefully
  it("handles getProjectFiles throwing gracefully", async () => {
    vi.mocked(getProjectFiles).mockRejectedValueOnce(
      new Error("db error: getProjectFiles failed")
    )

    const result = await runAutonomousWorkflow({
      projectId: "proj_files_fail",
      sessionId: "sess_files_fail",
      userId: "user_files_fail",
      userPrompt: "Get files fails",
      runId: "run_files_fail",
    })

    expect(result.success).toBe(false)
    expect(result.summary).toContain("db error: getProjectFiles failed")
    expect(updateAgentRunStatus).toHaveBeenLastCalledWith(
      "run_files_fail",
      "failed",
      {
        errorSummary: "db error: getProjectFiles failed",
      }
    )
  })

  // [U16] - assert result.durationMs > 0
  it("returns a positive durationMs on completion", async () => {
    vi.mocked(workflowGraph.invoke).mockImplementationOnce(async () => {
      await new Promise((resolve) => setTimeout(resolve, 5))
      return {
        vfsSnapshot: {},
        buildResults: [],
        fixAttempts: 0,
        progressLog: [],
      } as never
    })

    const result = await runAutonomousWorkflow({
      projectId: "proj_dur",
      sessionId: "sess_dur",
      userId: "user_dur",
      userPrompt: "Duration test",
      runId: "run_dur",
    })

    expect(result.durationMs).toBeGreaterThan(0)
  })
})
