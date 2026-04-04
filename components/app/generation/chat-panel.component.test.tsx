import { useChat } from "@ai-sdk/react"
import type { ComponentProps, ReactNode } from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { render } from "vitest-browser-react"
import { page } from "vitest/browser"

import { useWorkflowStream } from "@/hooks/useWorkflowStream"
import { useIDEStore } from "@/store/useIDEStore"
import { toast } from "sonner"
import ChatPanel from "./ChatPanel"

let mockChatMessages: Array<{
  id: string
  role: "user" | "assistant"
  parts: Array<{ type: string; text?: string }>
}> = []

vi.mock("@assistant-ui/react", async () => {
  const actual = await vi.importActual<typeof import("@assistant-ui/react")>(
    "@assistant-ui/react"
  )

  return {
    ...actual,
    AssistantRuntimeProvider: ({ children }: { children: ReactNode }) => (
      <div data-testid="runtime-provider">{children}</div>
    ),
    ComposerPrimitive: {
      Root: ({ children, ...props }: { children: ReactNode }) => (
        <div {...props}>{children}</div>
      ),
      Input: (props: ComponentProps<"textarea">) => (
        <textarea aria-label="composer-input" {...props} />
      ),
      Send: ({ children, ...props }: { children: ReactNode }) => (
        <button type="button" aria-label="composer-send" {...props}>
          {children}
        </button>
      ),
    },
    ThreadPrimitive: {
      Root: ({ children, ...props }: { children: ReactNode }) => (
        <div {...props}>{children}</div>
      ),
      Viewport: ({ children, ...props }: { children: ReactNode }) => (
        <div {...props}>{children}</div>
      ),
      Empty: ({ children }: { children: ReactNode }) => <div>{children}</div>,
      Messages: () => (
        <div data-testid="thread-messages">
          {mockChatMessages.flatMap((message) =>
            message.parts
              .filter((part) => part.type === "text" && part.text)
              .map((part, index) => (
                <div key={`${message.id}-${index}`}>{part.text}</div>
              ))
          )}
        </div>
      ),
    },
  }
})

vi.mock("@assistant-ui/react-ai-sdk", () => ({
  useAISDKRuntime: vi.fn(() => ({ id: "runtime" })),
}))

vi.mock("@/components/model-selector", () => ({
  ModelSelector: () => <div>Model selector</div>,
}))

vi.mock("@/hooks/useWorkflowStream", () => ({
  useWorkflowStream: vi.fn(),
}))

vi.mock("@ai-sdk/react", () => ({
  useChat: vi.fn(),
}))

vi.mock("ai", () => ({
  DefaultChatTransport: class DefaultChatTransport {
    options: unknown

    constructor(options: unknown) {
      this.options = options
    }
  },
}))

vi.mock("next/navigation", () => ({
  useRouter: vi.fn(() => ({ replace: vi.fn() })),
  useSearchParams: vi.fn(() => new URLSearchParams("")),
}))

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    warning: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}))

describe("ChatPanel app flow", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockChatMessages = []

    useIDEStore.setState({
      bootStatus: "ready",
      terminalOutput: "",
      autoFixEnabled: false,
      setAutoFixEnabled: (enabled: boolean) =>
        useIDEStore.setState({ autoFixEnabled: enabled }),
      setIsAIGenerating: vi.fn(),
      handleWorkflowComplete: vi.fn(),
    })

    vi.mocked(useChat).mockImplementation(
      () =>
        ({
          messages: mockChatMessages,
          sendMessage: vi.fn(),
          setMessages: vi.fn(),
          status: "ready",
        }) as never
    )

    vi.mocked(useWorkflowStream).mockReturnValue({
      events: [],
      isComplete: false,
      error: null,
    })
  })

  it("renders workflow progress and stream errors in the chat feed", async () => {
    vi.mocked(useWorkflowStream).mockReturnValue({
      events: [
        {
          type: "progress",
          node: "pmAgent",
          level: "info",
          message: "Task 1/2: Build app shell",
        },
      ],
      isComplete: false,
      error: "socket dropped",
    })

    render(
      <ChatPanel
        projectId="project_1"
        sessionId="session_1"
        initialMessages={[]}
      />
    )

    await expect
      .element(page.getByText("Task 1/2: Build app shell"))
      .toBeVisible()
    await expect
      .element(page.getByText("Stream error: socket dropped"))
      .toBeVisible()
  })

  it("shows workflow completion indicator when stream is complete", async () => {
    vi.mocked(useWorkflowStream).mockReturnValue({
      events: [
        {
          type: "progress",
          node: "verifier",
          level: "success",
          message: "Done",
        },
      ],
      isComplete: true,
      error: null,
    })

    render(
      <ChatPanel
        projectId="project_1"
        sessionId="session_1"
        initialMessages={[]}
      />
    )

    await expect.element(page.getByText("Workflow complete")).toBeVisible()
  })

  it("auto-fix sends a prompt when terminal errors appear", async () => {
    const sendMessage = vi.fn()

    useIDEStore.setState({
      terminalOutput:
        "vite v6\nFailed to compile because of missing export in src/App.tsx",
      autoFixEnabled: true,
    })

    vi.mocked(useChat).mockReturnValue({
      messages: [],
      sendMessage,
      setMessages: vi.fn(),
      status: "ready",
    } as never)

    render(
      <ChatPanel
        projectId="project_1"
        sessionId="session_1"
        initialMessages={[]}
      />
    )

    await vi.waitFor(() => {
      expect(sendMessage).toHaveBeenCalledTimes(1)
    })

    expect(sendMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        text: expect.stringContaining("Failed to compile"),
      })
    )
    expect(toast.info).toHaveBeenCalledTimes(1)
  })

  it("does not auto-send a fix prompt when auto-fix is disabled", async () => {
    const sendMessage = vi.fn()

    useIDEStore.setState({
      terminalOutput: "Error: compile failed in src/App.tsx",
      autoFixEnabled: false,
    })

    vi.mocked(useChat).mockReturnValue({
      messages: mockChatMessages,
      sendMessage,
      setMessages: vi.fn(),
      status: "ready",
    } as never)

    render(
      <ChatPanel
        projectId="project_1"
        sessionId="session_1"
        initialMessages={[]}
      />
    )

    await vi.waitFor(() => {
      expect(toast.error).toHaveBeenCalledTimes(1)
    })
    expect(sendMessage).not.toHaveBeenCalled()
  })

  it("renders initialMessages text in the thread", async () => {
    const initialMessages = [
      {
        id: "m1",
        role: "user" as const,
        parts: [{ type: "text", text: "Please build a navbar" }],
      },
    ]
    mockChatMessages = initialMessages

    render(
      <ChatPanel
        projectId="project_1"
        sessionId="session_1"
        initialMessages={initialMessages as never}
      />
    )

    await expect.element(page.getByText("Please build a navbar")).toBeVisible()
  })

  it("hides workflow section when there are no events and no active run", async () => {
    vi.mocked(useWorkflowStream).mockReturnValue({
      events: [],
      isComplete: false,
      error: null,
    })

    render(
      <ChatPanel
        projectId="project_1"
        sessionId="session_1"
        initialMessages={[]}
      />
    )

    await vi.waitFor(() => {
      expect(document.body.textContent || "").not.toContain("Workflow running")
      expect(document.body.textContent || "").not.toContain("Workflow complete")
    })
  })
})
