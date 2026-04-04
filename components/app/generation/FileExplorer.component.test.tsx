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

    const createDirectory = vi.fn(async (path: string) => {
      const current = useIDEStore.getState().vfs
      useIDEStore.setState({
        vfs: {
          ...current,
          [path]: {
            type: "directory",
            path,
            name: path.split("/").pop() ?? path,
            lastModified: Date.now(),
          },
        },
      })
    })

    const deleteNode = vi.fn(async (path: string) => {
      const current = useIDEStore.getState().vfs
      const next = { ...current }

      for (const key of Object.keys(next)) {
        if (key === path || key.startsWith(`${path}/`)) {
          delete next[key]
        }
      }

      useIDEStore.setState({ vfs: next })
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
      createDirectory,
      deleteNode,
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

  it("deletes a file from the tree when clicking its delete action", async () => {
    useIDEStore.setState((state) => ({
      vfs: {
        ...state.vfs,
        "notes.ts": {
          type: "file",
          path: "notes.ts",
          name: "notes.ts",
          content: "console.log('hi')",
          lastModified: Date.now(),
        },
      },
    }))

    render(<FileExplorer />)

    await expect.element(page.getByText("notes.ts")).toBeVisible()
    await userEvent.click(page.getByTitle("Delete notes.ts"))

    await vi.waitFor(() => {
      expect(useIDEStore.getState().vfs["notes.ts"]).toBeUndefined()
    })
  })

  it("creates a new directory from the root action", async () => {
    render(<FileExplorer />)

    await userEvent.click(page.getByTitle("New Folder at Root"))

    const input = page.getByRole("textbox").first()
    await expect.element(input).toBeVisible()
    await userEvent.type(input, "assets")
    await userEvent.keyboard("{Enter}")

    await expect.element(page.getByText("assets")).toBeVisible()
    expect(useIDEStore.getState().vfs["assets"]?.type).toBe("directory")
  })
})
