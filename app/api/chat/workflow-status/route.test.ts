import { getWorkflowStatus } from "@/lib/agent/workflow-status"
import { getProject } from "@/lib/db/queries"
import { createClient } from "@/lib/server"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { GET } from "./route"

vi.mock("@/lib/server", () => ({
  createClient: vi.fn(),
}))

vi.mock("@/lib/db/queries", () => ({
  getProject: vi.fn(),
}))

vi.mock("@/lib/agent/workflow-status", () => ({
  getWorkflowStatus: vi.fn(),
}))

describe("GET /api/chat/workflow-status", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("returns 401 for unauthenticated user", async () => {
    vi.mocked(createClient).mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: null } }),
      },
    } as never)

    const response = await GET(
      new Request(
        "http://localhost/api/chat/workflow-status?projectId=p&sessionId=s"
      )
    )

    expect(response.status).toBe(401)
  })

  it("returns 400 when projectId or sessionId is missing", async () => {
    vi.mocked(createClient).mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: "u1" } } }),
      },
    } as never)

    const response = await GET(
      new Request("http://localhost/api/chat/workflow-status?projectId=p")
    )

    expect(response.status).toBe(400)
  })

  it("returns 403 when project does not belong to user", async () => {
    vi.mocked(createClient).mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: "u1" } } }),
      },
    } as never)

    vi.mocked(getProject).mockResolvedValue({ user_id: "u2" } as never)

    const response = await GET(
      new Request(
        "http://localhost/api/chat/workflow-status?projectId=p&sessionId=s"
      )
    )

    expect(response.status).toBe(403)
  })

  it("returns workflow status with deprecation markers", async () => {
    vi.mocked(createClient).mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: "u1" } } }),
      },
    } as never)

    vi.mocked(getProject).mockResolvedValue({ user_id: "u1" } as never)
    vi.mocked(getWorkflowStatus).mockResolvedValue({
      runId: "run_1",
      projectId: "p",
      sessionId: "s",
      status: "running",
      currentNode: "pmAgent",
      currentTaskId: null,
      currentTaskDescription: null,
      tasks: [],
      progressLog: [],
      startedAt: 1,
      updatedAt: 2,
      durationMs: 1,
      nodeTimings: [],
    } as never)

    const response = await GET(
      new Request(
        "http://localhost/api/chat/workflow-status?projectId=p&sessionId=s"
      )
    )

    expect(response.status).toBe(200)
    expect(response.headers.get("Deprecation")).toBe("true")

    const payload = await response.json()
    expect(payload.deprecated).toBe(true)
    expect(payload.status.runId).toBe("run_1")
  })
})
