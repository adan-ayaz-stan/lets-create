import { AgentState, Task } from "./state";

export function createMockState(overrides?: Partial<typeof AgentState.State>): typeof AgentState.State {
  return {
    userPrompt: 'Test prompt',
    vfsSnapshot: {},
    projectId: 'test_proj',
    sessionId: 'test_sess',
    agentRunId: 'test_run',
    liveRunKey: null,
    taskDbIds: {},
    tasks: [],
    completedTasks: {},
    currentTaskId: null,
    buildResults: [],
    fixAttempts: 0,
    progressLog: [],
    ...overrides,
  }
}

export function createMockTask(overrides?: Partial<Task>): Task {
  return {
    id: 'test_task_1',
    description: 'Test task description',
    fileToCreate: 'src/components/TestComponent.tsx',
    filesToRead: [],
    dependsOn: [],
    status: 'pending',
    ...overrides,
  }
}