import { beforeEach, describe, expect, it, vi } from "vitest"
import { render } from "vitest-browser-react"
import { page } from "vitest/browser"

import FileExplorer from "@/components/app/generation/FileExplorer"
import PreviewWindow from "@/components/app/generation/PreviewWindow"
import { useIDEStore } from "@/store/useIDEStore"
import CodeEditor from "./CodeEditor"

vi.mock("@monaco-editor/react", () => ({
  default: ({
    value,
    onChange,
  }: {
    value?: string
    onChange?: (next: string) => void
  }) => (
    <textarea
      aria-label="code-editor"
      value={value ?? ""}
      onInput={(event) =>
        onChange?.((event.target as HTMLTextAreaElement).value)
      }
    />
  ),
  useMonaco: () => null,
}))

describe("IDE workspace flow", () => {
  beforeEach(() => {
    vi.clearAllMocks()

    const createFile = vi.fn(async (path: string, content: string) => {
      const current = useIDEStore.getState().vfs
      useIDEStore.setState({
        vfs: {
          ...current,
          [path]: {
            type: "file",
            path,
            name: path.split("/").pop() ?? path,
            content,
            lastModified: Date.now(),
          },
        },
      })
    })

    useIDEStore.setState({
      vfs: {
        src: {
          type: "directory",
          path: "src",
          name: "src",
          lastModified: Date.now(),
        },
        "src/App.tsx": {
          type: "file",
          path: "src/App.tsx",
          name: "App.tsx",
          content: "export default function App(){ return <h1>Hello</h1> }",
          lastModified: Date.now(),
        },
      },
      activeFilePath: null,
      bootStatus: "ready",
      previewUrl: null,
      previewRefreshVersion: 0,
      isDevServerRestarting: false,
      isAIGenerating: false,
      createFile,
    })
  })

  it("moves from file selection to code editing and preview updates", async () => {
    render(
      <div className="grid h-screen grid-cols-3">
        <FileExplorer />
        <CodeEditor />
        <PreviewWindow />
      </div>
    )

    await expect
      .element(
        page.getByText("Select a file from the explorer to start coding.")
      )
      .toBeVisible()

    await page.getByText("App.tsx").click()

    const editor = page.getByRole("textbox", { name: "code-editor" })
    await expect
      .element(editor)
      .toHaveValue("export default function App(){ return <h1>Hello</h1> }")

    useIDEStore.setState({ previewUrl: "http://localhost:5173" })

    const preview = page.getByTitle("Preview")
    await expect.element(preview).toBeVisible()
    await expect
      .element(preview)
      .toHaveAttribute("src", "http://localhost:5173")

    useIDEStore.setState({ previewUrl: null, isAIGenerating: true })

    await expect
      .element(page.getByText("AI generating changes..."))
      .toBeVisible()
  })
})
