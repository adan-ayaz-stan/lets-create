import {
  getAgentTasks,
  getFullProgressLog,
  getLatestAgentRunForSession,
} from "@/lib/db/queries"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { getWorkflowStatus } from "./workflow-status"

vi.mock("@/lib/db/queries", () => ({
  getLatestAgentRunForSession: vi.fn(),
  getAgentTasks: vi.fn(),
  getFullProgressLog: vi.fn(),
}))

describe("getWorkflowStatus", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("returns null when no run exists", async () => {
    vi.mocked(getLatestAgentRunForSession).mockResolvedValue(null)

    const status = await getWorkflowStatus({
      projectId: "proj",
      sessionId: "sess",
    })

    expect(status).toBeNull()
    expect(getAgentTasks).not.toHaveBeenCalled()
    expect(getFullProgressLog).not.toHaveBeenCalled()
  })

  it("maps run/tasks/progress rows into a live status payload", async () => {
    vi.mocked(getLatestAgentRunForSession).mockResolvedValue({
      id: "run_1",
      project_id: "proj_1",
      chat_session_id: "sess_1",
      status: "verifying",
      error_summary: null,
      created_at: "2026-04-04T10:00:00.000Z",
      updated_at: "2026-04-04T10:01:00.000Z",
    } as never)

    vi.mocked(getAgentTasks).mockResolvedValue([
      {
        id: "task_1",
        description: "Build hero",
        status: "done",
        started_at: "2026-04-04T10:00:05.000Z",
      },
      {
        id: "task_2",
        description: "Build pricing",
        status: "in_progress",
        started_at: "2026-04-04T10:00:20.000Z",
      },
    ] as never)

    vi.mocked(getFullProgressLog).mockResolvedValue([
      {
        node: "pmAgent",
        message: "Planning complete",
        created_at: "2026-04-04T10:00:01.000Z",
      },
      {
        node: "dispatcher",
        message: "Dispatching task",
        created_at: "2026-04-04T10:00:10.000Z",
      },
      {
        node: "verifier",
        message: "Verifying files",
        created_at: "2026-04-04T10:00:50.000Z",
      },
    ] as never)

    const status = await getWorkflowStatus({
      projectId: "proj_1",
      sessionId: "sess_1",
    })

    expect(status).not.toBeNull()
    expect(status?.runId).toBe("run_1")
    expect(status?.status).toBe("running")
    expect(status?.currentNode).toBe("verifier")
    expect(status?.currentTaskId).toBe("task_2")
    expect(status?.currentTaskDescription).toBe("Build pricing")
    expect(status?.durationMs).toBe(60_000)
    expect(status?.progressLog.at(-1)).toContain("Verifying files")
    expect(status?.nodeTimings).toHaveLength(3)
    expect(status?.summary).toContain("Verifying files")
  })

  it("returns failed status with error summary when run failed", async () => {
    vi.mocked(getLatestAgentRunForSession).mockResolvedValue({
      id: "run_failed",
      project_id: "proj_1",
      chat_session_id: "sess_1",
      status: "failed",
      error_summary: "Compilation failed",
      created_at: "2026-04-04T10:00:00.000Z",
      updated_at: "2026-04-04T10:00:30.000Z",
    } as never)

    vi.mocked(getAgentTasks).mockResolvedValue([] as never)
    vi.mocked(getFullProgressLog).mockResolvedValue([] as never)

    const status = await getWorkflowStatus({
      projectId: "proj_1",
      sessionId: "sess_1",
    })

    expect(status?.status).toBe("failed")
    expect(status?.error).toBe("Compilation failed")
    expect(status?.currentNode).toBeNull()
  })

  // [U17] executing maps to running
  it("maps 'executing' run status to 'running'", async () => {
    vi.mocked(getLatestAgentRunForSession).mockResolvedValue({
      id: "run_exec",
      project_id: "proj_1",
      chat_session_id: "sess_1",
      status: "executing",
      error_summary: null,
      created_at: "2026-04-04T10:00:00.000Z",
      updated_at: "2026-04-04T10:00:30.000Z",
    } as never)

    vi.mocked(getAgentTasks).mockResolvedValue([] as never)
    vi.mocked(getFullProgressLog).mockResolvedValue([] as never)

    const status = await getWorkflowStatus({
      projectId: "proj_1",
      sessionId: "sess_1",
    })

    expect(status?.status).toBe("running")
  })

  // [U18] completed maps to done for tasks
  it("maps 'completed' task status to 'done'", async () => {
    vi.mocked(getLatestAgentRunForSession).mockResolvedValue({
      id: "run_comp",
      project_id: "proj_1",
      chat_session_id: "sess_1",
      status: "completed",
      error_summary: null,
      created_at: "2026-04-04T10:00:00.000Z",
      updated_at: "2026-04-04T10:00:30.000Z",
    } as never)

    vi.mocked(getAgentTasks).mockResolvedValue([
      {
        id: "task_comp",
        description: "Completed task",
        status: "completed",
        started_at: "2026-04-04T10:00:05.000Z",
      },
    ] as never)
    
    vi.mocked(getFullProgressLog).mockResolvedValue([] as never)

    const status = await getWorkflowStatus({
      projectId: "proj_1",
      sessionId: "sess_1",
    })

    const completedTask = status?.tasks.find((t) => t.id === "task_comp")
    expect(completedTask?.status).toBe("done")
  })
})
