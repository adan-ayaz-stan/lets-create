import { describe, expect, it } from "vitest"
import { createMockState } from "../test-utils"
import { dispatcherNode } from "./dispatcher"

describe("dispatcherNode", () => {
  it("dispatches the next pending task with satisfied dependencies", async () => {
    const state = createMockState({
      tasks: [
        {
          id: "t1",
          description: "Build hero",
          fileToCreate: "components/Hero.tsx",
          filesToRead: [],
          dependsOn: [],
          status: "done",
        },
        {
          id: "t2",
          description: "Build pricing",
          fileToCreate: "components/Pricing.tsx",
          filesToRead: [],
          dependsOn: ["t1"],
          status: "pending",
        },
      ],
      completedTasks: {
        t1: {
          id: "t1",
          description: "Build hero",
          fileToCreate: "components/Hero.tsx",
          filesToRead: [],
          dependsOn: [],
          status: "done",
        },
      },
    })

    const result = await dispatcherNode(state)

    expect(result.currentTaskId).toBe("t2")
    expect(result.progressLog[0]).toContain("Dispatching task 2/2")
    expect(result.progressLog[0]).toContain("Build pricing")
  })

  it("returns null currentTaskId when no dispatchable task remains", async () => {
    const state = createMockState({
      tasks: [
        {
          id: "t1",
          description: "Build hero",
          fileToCreate: "components/Hero.tsx",
          filesToRead: [],
          dependsOn: [],
          status: "done",
        },
      ],
      completedTasks: {
        t1: {
          id: "t1",
          description: "Build hero",
          fileToCreate: "components/Hero.tsx",
          filesToRead: [],
          dependsOn: [],
          status: "done",
        },
      },
    })

    const result = await dispatcherNode(state)

    expect(result.currentTaskId).toBeNull()
    expect(result.progressLog).toEqual([
      "All tasks have been dispatched and executed.",
    ])
  })

  it("does not dispatch a task whose dependencies are incomplete", async () => {
    const state = createMockState({
      tasks: [
        {
          id: "t2",
          description: "Build pricing",
          fileToCreate: "components/Pricing.tsx",
          filesToRead: [],
          dependsOn: ["t1"],
          status: "pending",
        },
      ],
      completedTasks: {},
    })

    const result = await dispatcherNode(state)

    expect(result.currentTaskId).toBeNull()
    expect(result.progressLog[0]).toContain("dispatched and executed")
  })
})
