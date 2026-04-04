import { AgentState } from "./state";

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