import { beforeEach, describe, expect, it, vi } from "vitest"
import { render } from "vitest-browser-react"
import { page } from "vitest/browser"

import TerminalPanel from "@/components/app/generation/TerminalPanel"
import { useIDEStore } from "@/store/useIDEStore"

vi.mock("@xterm/xterm", () => {
  class MockTerminal {
    private host: HTMLElement | null = null
    private buffer = ""

    constructor(_: unknown) {}

    loadAddon(_: unknown) {}

    open(node: HTMLElement) {
      this.host = node
    }

    write(text: string) {
      this.buffer += text
      if (this.host) {
        this.host.textContent = this.buffer
      }
    }

    clear() {
      this.buffer = ""
      if (this.host) {
        this.host.textContent = ""
      }
    }

    dispose() {}
  }

  return {
    Terminal: MockTerminal,
  }
})

vi.mock("@xterm/addon-fit", () => ({
  FitAddon: class MockFitAddon {
    fit() {}
  },
}))

describe("TerminalPanel", () => {
  beforeEach(() => {
    vi.clearAllMocks()

    globalThis.ResizeObserver = class {
      observe() {}
      disconnect() {}
      unobserve() {}
    } as never

    useIDEStore.setState({
      terminalOutput: "",
    })
  })

  it("renders terminal output from the store", async () => {
    useIDEStore.setState({
      terminalOutput: "build started...\ncompile complete",
    })

    render(<TerminalPanel />)

    await expect.element(page.getByText("build started...")).toBeVisible()
    await expect.element(page.getByText("compile complete")).toBeVisible()
  })

  it("clears rendered terminal content when output is reset", async () => {
    useIDEStore.setState({
      terminalOutput: "line one\nline two",
    })

    render(<TerminalPanel />)

    await expect.element(page.getByText("line one")).toBeVisible()
    useIDEStore.setState({ terminalOutput: "" })

    await vi.waitFor(() => {
      expect(document.body.textContent || "").not.toContain("line one")
      expect(document.body.textContent || "").not.toContain("line two")
    })
  })
})
