import { beforeEach, describe, expect, it, vi } from "vitest"
import { render } from "vitest-browser-react"
import { page, userEvent } from "vitest/browser"

import FileExplorer from "@/components/app/generation/FileExplorer"
import { useIDEStore } from "@/store/useIDEStore"

describe("FileExplorer", () => {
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
      },
      activeFilePath: null,
      createFile,
      createDirectory: vi.fn(async () => {}),
      deleteNode: vi.fn(async () => {}),
      setActiveFile: vi.fn(),
    })
  })

  it("creates a new file from the root action and shows it in the tree", async () => {
    render(<FileExplorer />)

    await userEvent.click(page.getByTitle("New File at Root"))

    const input = page.getByRole("textbox").first()
    await expect.element(input).toBeVisible()
    await userEvent.type(input, "notes.ts")
    await userEvent.keyboard("{Enter}")

    await expect.element(page.getByText("notes.ts")).toBeVisible()
    expect(useIDEStore.getState().vfs["notes.ts"]?.type).toBe("file")
  })
})
