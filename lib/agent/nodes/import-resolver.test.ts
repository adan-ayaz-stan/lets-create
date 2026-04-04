import { generateText } from "ai"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { createMockState } from "../test-utils"
import { importResolverNode } from "./import-resolver"

vi.mock("ai", () => ({
  generateText: vi.fn(),
  tool: vi.fn((config) => config),
}))

describe("importResolverNode", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("skips import resolution when there are no unresolved import errors", async () => {
    const state = createMockState({
      buildResults: [{ success: true, errors: [], attempt: 1 }],
      vfsSnapshot: {
        "src/App.tsx": "export default function App(){ return <div/> }",
      },
    })

    const result = await importResolverNode(state)

    expect(result.progressLog).toEqual([
      "Skipping import resolution—no unresolved imports detected.",
    ])
    expect(generateText).not.toHaveBeenCalled()
  })

  it("creates missing files to resolve imports", async () => {
    vi.mocked(generateText).mockImplementation(async (options: unknown) => {
      const tools = (
        options as {
          tools: {
            createFile: {
              execute: (input: {
                path: string
                content: string
              }) => Promise<unknown>
            }
          }
        }
      ).tools

      await tools.createFile.execute({
        path: "src/components/Button.tsx",
        content: "export const Button = () => <button>OK</button>",
      })
      return { text: "Resolved import by adding file" } as never
    })

    const state = createMockState({
      buildResults: [
        {
          success: false,
          errors: [
            {
              file: "src/App.tsx",
              line: 1,
              message:
                "Cannot resolve local import './components/Button'. Checked: src/components/Button.tsx",
              code: "unresolved-import",
            },
          ],
          attempt: 1,
        },
      ],
      vfsSnapshot: {
        "src/App.tsx":
          "import { Button } from './components/Button'; export default function App(){ return <Button/> }",
      },
    })

    const result = await importResolverNode(state)

    expect(result.vfsSnapshot?.["src/components/Button.tsx"]).toContain(
      "Button"
    )
    expect(result.progressLog?.[0]).toContain(
      "Resolving 1 file(s) with broken imports"
    )
    expect(result.progressLog?.[1]).toContain("Made 1 changes")
  })

  // [U11] - resolver uses patchFile to fix import
  it("uses patchFile to fix import", async () => {
    vi.mocked(generateText).mockImplementation(async (options: unknown) => {
      const tools = (
        options as {
          tools: {
            patchFile: {
              execute: (input: {
                path: string
                unidiffPatch: string
              }) => Promise<unknown>
            }
          }
        }
      ).tools

      await tools.patchFile.execute({
        path: "src/App.tsx",
        unidiffPatch: `--- src/App.tsx
+++ src/App.tsx
@@ -1,1 +1,1 @@
-import X from './x'
+import X from './XComponent'
`,
      })
      return { text: "Resolved import by patching file" } as never
    })

    const state = createMockState({
      buildResults: [
        {
          success: false,
          errors: [
            {
              file: "src/App.tsx",
              line: 1,
              message: "Cannot resolve local import './x'",
              code: "unresolved-import",
            },
          ],
          attempt: 1,
        },
      ],
      vfsSnapshot: {
        "src/App.tsx": "import X from './x'",
      },
    })

    const result = await importResolverNode(state)

    expect(result.vfsSnapshot?.["src/App.tsx"]).toContain(
      "import X from './XComponent'"
    )
    expect(
      result.progressLog?.some((log) => log.includes("Made 1 changes"))
    ).toBe(true)
  })

  it("returns failure progress when resolver execution throws", async () => {
    vi.mocked(generateText).mockRejectedValue(new Error("provider unavailable"))

    const state = createMockState({
      buildResults: [
        {
          success: false,
          errors: [
            {
              file: "src/App.tsx",
              message: "Cannot resolve local import './x'",
              code: "unresolved-import",
            },
          ],
          attempt: 1,
        },
      ],
      vfsSnapshot: {
        "src/App.tsx": "import X from './x'",
      },
    })

    const result = await importResolverNode(state)

    expect(result.progressLog?.[0]).toContain("Failed to resolve imports")
    expect(result.progressLog?.[0]).toContain("provider unavailable")
  })

  it("prefers structured importSpecifier values when building missing specifier context", async () => {
    vi.mocked(generateText).mockResolvedValue({ text: "noop" } as never)

    const state = createMockState({
      buildResults: [
        {
          success: false,
          errors: [
            {
              file: "src/App.tsx",
              message: "unresolved import without quoted specifier",
              code: "unresolved-import",
              importSpecifier: "@/lib/utils",
            },
          ],
          attempt: 1,
        },
      ],
      vfsSnapshot: {
        "src/App.tsx": "import { cn } from '@/lib/utils'",
      },
    })

    await importResolverNode(state)

    expect(generateText).toHaveBeenCalledWith(
      expect.objectContaining({
        system: expect.stringContaining(
          "Likely missing specifiers: @/lib/utils"
        ),
      })
    )
  })

  it("rejects unsafe patch paths", async () => {
    vi.mocked(generateText).mockImplementation(async (options: unknown) => {
      const tools = (
        options as {
          tools: {
            patchFile: {
              execute: (input: {
                path: string
                unidiffPatch: string
              }) => Promise<unknown>
            }
          }
        }
      ).tools

      await tools.patchFile.execute({
        path: "../outside.ts",
        unidiffPatch: "--- a\n+++ b\n@@ -1,1 +1,1 @@\n-a\n+b",
      })
      return { text: "unreachable" } as never
    })

    const state = createMockState({
      buildResults: [
        {
          success: false,
          errors: [
            {
              file: "src/App.tsx",
              message: "Cannot resolve local import './x'",
              code: "unresolved-import",
            },
          ],
          attempt: 1,
        },
      ],
      vfsSnapshot: {
        "src/App.tsx": "import X from './x'",
      },
    })

    const result = await importResolverNode(state)
    expect(result.progressLog?.[0]).toContain("Failed to resolve imports")
    expect(result.progressLog?.[0]).toContain("Unsafe path segment")
  })
})
