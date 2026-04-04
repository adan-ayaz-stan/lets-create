import { describe, expect, it } from "vitest"
import { createMockState } from "../test-utils"
import { verifierNode } from "./verifier"

describe("verifierNode", () => {
  it("halts verification if a task previously failed", async () => {
    const state = createMockState({
      tasks: [
        {
          id: "1",
          description: "desc",
          fileToCreate: "src/App.tsx",
          filesToRead: [],
          dependsOn: [],
          status: "failed",
        },
      ],
      fixAttempts: 0,
    })

    const result = await verifierNode(state)

    expect(result.buildResults?.[0]?.success).toBe(false)
    expect(result.progressLog?.[0]).toContain("Verification halted")
  })

  it("halts verification when unfinished tasks remain", async () => {
    const state = createMockState({
      tasks: [
        {
          id: "1",
          description: "desc",
          fileToCreate: "src/App.tsx",
          filesToRead: [],
          dependsOn: [],
          status: "pending",
        },
      ],
      fixAttempts: 1,
    })

    const result = await verifierNode(state)

    expect(result.buildResults?.[0]?.success).toBe(false)
    expect(result.buildResults?.[0]?.attempt).toBe(2)
    expect(result.progressLog?.[0]).toContain("remain unfinished")
  })

  it("passes verification on clean code with resolvable imports", async () => {
    const state = createMockState({
      tasks: [
        {
          id: "1",
          description: "desc",
          fileToCreate: "src/App.tsx",
          filesToRead: [],
          dependsOn: [],
          status: "done",
        },
      ],
      vfsSnapshot: {
        "src/App.tsx": `
          import { Button } from './components/Button';
          export default function App() { return <Button />; }
        `,
        "src/components/Button.tsx":
          "export const Button = () => <button>Hi</button>",
      },
      fixAttempts: 0,
    })

    const result = await verifierNode(state)

    expect(result.buildResults?.[0]?.success).toBe(true)
    expect(result.buildResults?.[0]?.errors).toHaveLength(0)
    expect(result.progressLog?.[0]).toContain("Verified")
  })

  it("catches unresolved local relative imports", async () => {
    const state = createMockState({
      tasks: [
        {
          id: "1",
          description: "desc",
          fileToCreate: "src/App.tsx",
          filesToRead: [],
          dependsOn: [],
          status: "done",
        },
      ],
      vfsSnapshot: {
        "src/App.tsx": `
          import { Button } from './components/Button';
          export default function App() { return <Button />; }
        `,
      },
      fixAttempts: 0,
    })

    const result = await verifierNode(state)

    expect(result.buildResults?.[0]?.success).toBe(false)
    expect(result.buildResults?.[0]?.errors[0]?.message).toContain(
      "Cannot resolve local import"
    )
    expect(result.progressLog?.[1]).toContain("routing for fixes")
  })

  it("catches unresolved PascalCase bare imports", async () => {
    const state = createMockState({
      tasks: [
        {
          id: "1",
          description: "desc",
          fileToCreate: "src/App.tsx",
          filesToRead: [],
          dependsOn: [],
          status: "done",
        },
      ],
      vfsSnapshot: {
        "src/App.tsx":
          "import HeroCard from 'HeroCard'; export default function App(){ return <HeroCard/> }",
      },
      fixAttempts: 0,
    })

    const result = await verifierNode(state)
    const messages =
      result.buildResults?.[0]?.errors?.map((e) => e.message) || []

    expect(messages.join(" ")).toContain("Cannot resolve import 'HeroCard'")
  })

  it("catches invalid TypeScript/JSX syntax", async () => {
    const state = createMockState({
      tasks: [
        {
          id: "1",
          description: "desc",
          fileToCreate: "src/App.tsx",
          filesToRead: [],
          dependsOn: [],
          status: "done",
        },
      ],
      vfsSnapshot: {
        "src/App.tsx":
          "export default function App() { return <div>Missing closing tag }",
      },
      fixAttempts: 0,
    })

    const result = await verifierNode(state)

    expect(result.buildResults?.[0]?.success).toBe(false)
    expect(result.buildResults?.[0]?.errors?.length).toBeGreaterThan(0)
  })
})
