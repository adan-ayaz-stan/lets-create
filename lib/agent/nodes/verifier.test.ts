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

  // U1 – fixAttempts must INCREMENT on failed-task branch (B1/B2 regression)
  it("increments fixAttempts (not resets to 1) when a task failed", async () => {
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
      fixAttempts: 2,
    })

    const result = await verifierNode(state)

    // Should be 3 (previous 2 + 1), not reset to 1
    expect(result.fixAttempts).toBe(3)
    expect(result.buildResults?.[0]?.success).toBe(false)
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

  // U2 – fixAttempts increments on unfinished-tasks branch
  it("increments fixAttempts (not resets to 1) when tasks are unfinished", async () => {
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

    expect(result.fixAttempts).toBe(2)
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

  // [U2] - test: @/lib/utils alias resolves correctly
  it("resolves @/ imports correctly when the file exists in the snapshot", async () => {
    const state = createMockState({
      tasks: [{ id: "1", description: "desc", fileToCreate: "src/App.tsx", filesToRead: [], dependsOn: [], status: "done" }],
      vfsSnapshot: {
        "src/App.tsx": `
          import { cn } from '@/lib/utils';
          export default function App() { return <div className={cn("hi")} />; }
        `,
        "src/lib/utils.ts": "export function cn(...args: any[]) { return args.join(' '); }",
      },
      fixAttempts: 0,
    })

    const result = await verifierNode(state)
    expect(result.buildResults?.[0]?.success).toBe(true)
  })

  // [U3] - test: ../components/Button parent-relative import resolves
  it("resolves ../ parent-relative imports correctly", async () => {
    const state = createMockState({
      tasks: [{ id: "1", description: "desc", fileToCreate: "src/pages/Home.tsx", filesToRead: [], dependsOn: [], status: "done" }],
      vfsSnapshot: {
        "src/pages/Home.tsx": `
          import { Button } from '../components/Button';
          export default function Home() { return <Button />; }
        `,
        "src/components/Button.tsx": "export const Button = () => <button>Hi</button>",
      },
      fixAttempts: 0,
    })

    const result = await verifierNode(state)
    expect(result.buildResults?.[0]?.success).toBe(true)
  })

  // [U4] - test: barrel index import ./components resolves to ./components/index.tsx
  it("resolves barrel index imports correctly", async () => {
    const state = createMockState({
      tasks: [{ id: "1", description: "desc", fileToCreate: "src/App.tsx", filesToRead: [], dependsOn: [], status: "done" }],
      vfsSnapshot: {
        "src/App.tsx": `
          import { Button } from './components';
          export default function App() { return <Button />; }
        `,
        "src/components/index.tsx": "export * from './Button';",
        "src/components/Button.tsx": "export const Button = () => <button>Hi</button>",
      },
      fixAttempts: 0,
    })

    const result = await verifierNode(state)
    expect(result.buildResults?.[0]?.success).toBe(true)
  })


  // U3 – fixAttempts must NOT be emitted on a successful verification run
  it("does not return fixAttempts on successful verification", async () => {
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
          "export default function App() { return <div>Hi</div>; }",
      },
      fixAttempts: 0,
    })

    const result = await verifierNode(state)

    expect(result.buildResults?.[0]?.success).toBe(true)
    // fixAttempts should be absent (undefined) on the success path
    expect((result as { fixAttempts?: number }).fixAttempts).toBeUndefined()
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

  // U4 – fixAttempts increments on diagnostic-failure branch
  it("increments fixAttempts on diagnostic failures", async () => {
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
      fixAttempts: 1,
    })

    const result = await verifierNode(state)

    expect(result.fixAttempts).toBe(2)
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
