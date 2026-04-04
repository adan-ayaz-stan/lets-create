import { appConfig } from "@/config/app.config"
import {
  createWorkflowRun,
  runAutonomousWorkflow,
} from "@/lib/agent/run-autonomous-workflow"
import { getModel } from "@/lib/ai"
import {
  addMessage,
  getProject,
  getUserDailyMessageCount,
} from "@/lib/db/queries"
import { createClient } from "@/lib/server"
import { convertToModelMessages, streamText } from "ai"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { POST } from "./route"

vi.mock("next/server", () => ({
  after: (callback: () => void) => callback(),
}))

vi.mock("@/lib/server", () => ({
  createClient: vi.fn(),
}))

vi.mock("@/lib/db/queries", () => ({
  addMessage: vi.fn(),
  getProject: vi.fn(),
  getUserDailyMessageCount: vi.fn(),
}))

vi.mock("@/lib/ai", () => ({
  getModel: vi.fn(),
}))

vi.mock("@/lib/agent/run-autonomous-workflow", () => ({
  createWorkflowRun: vi.fn(),
  runAutonomousWorkflow: vi.fn(),
}))

vi.mock("ai", () => ({
  convertToModelMessages: vi.fn(),
  streamText: vi.fn(),
  tool: vi.fn((config: unknown) => config),
}))

function makeRequest(body: Record<string, unknown>) {
  return new Request("http://localhost/api/chat", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  })
}

function mockAuthUser(userId: string | null) {
  vi.mocked(createClient).mockResolvedValue({
    auth: {
      getUser: vi
        .fn()
        .mockResolvedValue({ data: { user: userId ? { id: userId } : null } }),
    },
  } as never)
}

describe("POST /api/chat", () => {
  beforeEach(() => {
    vi.clearAllMocks()

    mockAuthUser("user_1")

    vi.mocked(getProject).mockResolvedValue({
      id: "project_1",
      user_id: "user_1",
    } as never)

    vi.mocked(getUserDailyMessageCount).mockResolvedValue(0)

    vi.mocked(convertToModelMessages).mockResolvedValue([] as never)
    vi.mocked(getModel).mockReturnValue({ provider: "mock" } as never)

    vi.mocked(createWorkflowRun).mockResolvedValue({ runId: "run_123" })
    vi.mocked(runAutonomousWorkflow).mockResolvedValue({
      runId: "run_123",
      success: true,
      changedFiles: [],
      deletedFiles: [],
      progressLog: [],
      summary: "ok",
      durationMs: 1,
      fixAttempts: 0,
      buildResult: null,
    })

    vi.mocked(streamText).mockReturnValue({
      toUIMessageStreamResponse: () => new Response("ok", { status: 200 }),
    } as never)
  })

  it("returns 401 when unauthenticated", async () => {
    mockAuthUser(null)

    const response = await POST(
      makeRequest({
        projectId: "project_1",
        sessionId: "session_1",
        messages: [],
      })
    )

    expect(response.status).toBe(401)
  })

  it("returns 400 when required fields are missing", async () => {
    const response = await POST(makeRequest({ messages: [] }))

    expect(response.status).toBe(400)
  })

  it("returns 403 when project does not belong to the user", async () => {
    vi.mocked(getProject).mockResolvedValue({
      user_id: "someone_else",
    } as never)

    const response = await POST(
      makeRequest({
        projectId: "project_1",
        sessionId: "session_1",
        messages: [],
      })
    )

    expect(response.status).toBe(403)
  })

  it("returns 429 when daily rate limit is exceeded", async () => {
    vi.mocked(getUserDailyMessageCount).mockResolvedValue(
      appConfig.ai.userDailyMessageLimit
    )

    const response = await POST(
      makeRequest({
        projectId: "project_1",
        sessionId: "session_1",
        messages: [],
      })
    )

    expect(response.status).toBe(429)
  })

  it("records user message and wires startWorkflow tool on happy path", async () => {
    const messages = [
      {
        id: "m1",
        role: "user",
        parts: [{ type: "text", text: "Build a hero section" }],
      },
    ]

    const response = await POST(
      makeRequest({
        projectId: "project_1",
        sessionId: "session_1",
        messages,
        model: "openrouter/minimax/minimax-m2.5",
      })
    )

    expect(response.status).toBe(200)
    expect(addMessage).toHaveBeenCalledWith(
      "project_1",
      "session_1",
      "user",
      "Build a hero section"
    )

    expect(streamText).toHaveBeenCalledWith(
      expect.objectContaining({
        tools: expect.objectContaining({
          startWorkflow: expect.any(Object),
        }),
      })
    )

    const streamCall = vi.mocked(streamText).mock.calls[0]?.[0] as unknown as {
      tools: {
        startWorkflow: {
          execute: (input: { prompt: string }) => Promise<unknown>
        }
      }
    }

    await streamCall.tools.startWorkflow.execute({ prompt: "Add auth" })

    expect(createWorkflowRun).toHaveBeenCalledWith({
      projectId: "project_1",
      sessionId: "session_1",
      userId: "user_1",
      userPrompt: "Add auth",
    })

    expect(runAutonomousWorkflow).toHaveBeenCalledWith({
      projectId: "project_1",
      sessionId: "session_1",
      userId: "user_1",
      userPrompt: "Add auth",
      runId: "run_123",
    })
  })
})
