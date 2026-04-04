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

  // [U5] - taskNumber is not inflated by failed tasks
  it("does not inflate the dispatched task number with failed tasks", async () => {
    const state = createMockState({
      tasks: [
        { id: "t1", description: "T1", fileToCreate: "f1.ts", filesToRead: [], dependsOn: [], status: "done" },
        { id: "t2", description: "T2", fileToCreate: "f2.ts", filesToRead: [], dependsOn: [], status: "failed" },
        { id: "t3", description: "T3", fileToCreate: "f3.ts", filesToRead: [], dependsOn: [], status: "pending" },
      ],
      completedTasks: {
        t1: { id: "t1", description: "T1", fileToCreate: "f1.ts", filesToRead: [], dependsOn: [], status: "done" },
        t2: { id: "t2", description: "T2", fileToCreate: "f2.ts", filesToRead: [], dependsOn: [], status: "failed" },
      },
    })

    const result = await dispatcherNode(state)

    expect(result.currentTaskId).toBe("t3")
    expect(result.progressLog[0]).toContain("Dispatching task 2/3")
  })

  // [U6] - multiple leaf tasks pending -> first one dispatched
  it("dispatches the first purely independent pending task (leaf)", async () => {
    const state = createMockState({
      tasks: [
        { id: "t1", description: "T1", fileToCreate: "f1.ts", filesToRead: [], dependsOn: [], status: "pending" },
        { id: "t2", description: "T2", fileToCreate: "f2.ts", filesToRead: [], dependsOn: [], status: "pending" },
      ],
      completedTasks: {},
    })

    const result = await dispatcherNode(state)

    expect(result.currentTaskId).toBe("t1") // arrays are ordered, finds t1 first
    expect(result.progressLog[0]).toContain("Dispatching task 1/2")
  })

})
