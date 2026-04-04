import { getAgentRun, getProgressSince } from "@/lib/db/queries"
import { createClient } from "@/lib/server"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { GET } from "./route"

vi.mock("@/lib/db/queries", () => ({
  getAgentRun: vi.fn(),
  getProgressSince: vi.fn(),
}))

vi.mock("@/lib/server", () => ({
  createClient: vi.fn(),
}))

function parseSsePayload(raw: string) {
  return raw
    .split("\n\n")
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .map((chunk) => chunk.replace(/^data:\s*/, ""))
    .map((payload) => JSON.parse(payload))
}

describe("GET /api/workflow/stream/[runId]", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("returns 401 when user is unauthenticated", async () => {
    vi.mocked(createClient).mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: null } }),
      },
    } as never)

    const response = await GET(new Request("http://localhost"), {
      params: Promise.resolve({ runId: "run_1" }),
    })

    expect(response.status).toBe(401)
  })

  it("returns 403 when run does not belong to user", async () => {
    vi.mocked(createClient).mockResolvedValue({
      auth: {
        getUser: vi
          .fn()
          .mockResolvedValue({ data: { user: { id: "user_1" } } }),
      },
    } as never)

    vi.mocked(getAgentRun).mockResolvedValue({ user_id: "user_2" } as never)

    const response = await GET(new Request("http://localhost"), {
      params: Promise.resolve({ runId: "run_1" }),
    })

    expect(response.status).toBe(403)
  })

  it("streams progress and done events with changedFiles", async () => {
    vi.mocked(createClient).mockResolvedValue({
      auth: {
        getUser: vi
          .fn()
          .mockResolvedValue({ data: { user: { id: "user_1" } } }),
      },
    } as never)

    vi.mocked(getAgentRun)
      .mockResolvedValueOnce({
        id: "run_1",
        user_id: "user_1",
        status: "executing",
        created_at: "2026-04-04T10:00:00.000Z",
      } as never)
      .mockResolvedValueOnce({
        id: "run_1",
        user_id: "user_1",
        status: "completed",
        created_at: "2026-04-04T10:00:00.000Z",
        error_summary: null,
      } as never)

    vi.mocked(getProgressSince)
      .mockResolvedValueOnce([
        {
          id: 1,
          node: "pmAgent",
          level: "info",
          message: "Planning complete",
          created_at: "2026-04-04T10:00:01.000Z",
        },
      ] as never)
      .mockResolvedValueOnce([
        {
          id: 2,
          node: "workflow",
          level: "success",
          message: "Workflow completed",
          metadata: {
            changedFiles: ["components/Hero.tsx", "app/page.tsx"],
          },
          created_at: "2026-04-04T10:00:10.000Z",
        },
      ] as never)

    const response = await GET(new Request("http://localhost"), {
      params: Promise.resolve({ runId: "run_1" }),
    })

    expect(response.status).toBe(200)
    expect(response.headers.get("Content-Type")).toBe("text/event-stream")
    expect(response.headers.get("Access-Control-Allow-Credentials")).toBe(
      "true"
    )

    const raw = await response.text()
    const events = parseSsePayload(raw)

    expect(events[0]).toEqual(
      expect.objectContaining({
        type: "progress",
        node: "pmAgent",
        message: "Planning complete",
      })
    )

    expect(events[1]).toEqual(
      expect.objectContaining({
        type: "done",
        success: true,
        runId: "run_1",
        error: null,
        changedFiles: ["components/Hero.tsx", "app/page.tsx"],
      })
    )
  })

  it("streams an error event when polling throws", async () => {
    vi.mocked(createClient).mockResolvedValue({
      auth: {
        getUser: vi
          .fn()
          .mockResolvedValue({ data: { user: { id: "user_1" } } }),
      },
    } as never)

    vi.mocked(getAgentRun).mockResolvedValue({
      id: "run_1",
      user_id: "user_1",
      status: "executing",
      created_at: "2026-04-04T10:00:00.000Z",
    } as never)

    vi.mocked(getProgressSince).mockRejectedValue(new Error("db unavailable"))

    const response = await GET(new Request("http://localhost"), {
      params: Promise.resolve({ runId: "run_1" }),
    })

    const raw = await response.text()
    const events = parseSsePayload(raw)

    expect(events).toHaveLength(1)
    expect(events[0]).toEqual(
      expect.objectContaining({
        type: "error",
      })
    )
    expect(events[0].message).toContain("db unavailable")
  })
})
