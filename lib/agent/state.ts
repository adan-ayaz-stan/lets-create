// lib/agent/state.ts
import { Annotation } from "@langchain/langgraph"
import { z } from "zod"

// 1. Define our strict schemas
export const TaskSchema = z.object({
  id: z.string(),
  description: z.string().describe("What exactly needs to be done"),
  fileToCreate: z.string().describe("The primary file to create or modify"),
  filesToRead: z
    .array(z.string())
    .describe("Files the Coder Agent must read first for context"),
  dependsOn: z
    .array(z.string())
    .describe("IDs of tasks that must finish first"),
  blockTemplate: z
    .string()
    .optional()
    .describe("Template ID if matching a standard block"),
  status: z.enum(["pending", "in_progress", "done", "failed"]),
  output: z.string().optional(),
})

export type Task = z.infer<typeof TaskSchema>

export const BuildResultSchema = z.object({
  success: z.boolean(),
  errors: z.array(
    z.object({
      file: z.string(),
      line: z.number().optional(),
      message: z.string(),
      code: z.string().optional(),
      importSpecifier: z.string().optional(),
    })
  ),
  attempt: z.number(),
})

// 2. Define the Graph State
export const AgentState = Annotation.Root({
  // Inputs
  userPrompt: Annotation<string>,
  vfsSnapshot: Annotation<Record<string, string>>, // path -> content
  projectId: Annotation<string>,
  sessionId: Annotation<string>,
  agentRunId: Annotation<string | null>({
    reducer: (_, newState) => newState,
    default: () => null,
  }),
  liveRunKey: Annotation<string | null>({
    reducer: (_, newState) => newState,
    default: () => null,
  }),
  taskDbIds: Annotation<Record<string, string>>({
    reducer: (currentState, newState) => ({ ...currentState, ...newState }),
    default: () => ({}),
  }),

  // Orchestration
  tasks: Annotation<Task[]>({
    reducer: (currentState, newState) => newState, // PM Agent overwrites tasks
    default: () => [],
  }),

  completedTasks: Annotation<Record<string, Task>>({
    reducer: (currentState, newState) => ({ ...currentState, ...newState }), // Merge parallel updates
    default: () => ({}),
  }),

  // Routing State
  currentTaskId: Annotation<string | null>({
    reducer: (_, newState) => newState,
    default: () => null,
  }),

  // Verification
  buildResults: Annotation<z.infer<typeof BuildResultSchema>[]>({
    reducer: (currentState, newState) => [...currentState, ...newState], // Append new build results
    default: () => [],
  }),
  fixAttempts: Annotation<number>({
    reducer: (_, newState) => newState,
    default: () => 0,
  }),

  // UI Streaming
  progressLog: Annotation<string[]>({
    reducer: (currentState, newState) => [...currentState, ...newState],
    default: () => [],
  }),
})
