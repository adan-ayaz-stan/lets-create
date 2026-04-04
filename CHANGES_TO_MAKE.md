Looking at the codebase, there are significant architectural issues to resolve. Let me map out everything systematically.Here's the current architecture flow, then I'll give you the full change list:Here is the full change list to hand to your coding agent:

---

## File-by-file change list

### 1. `/app/api/chat/route.ts` — major rewrite

**Problem:** The `runAutonomousWorkflow` tool executes the entire LangGraph graph synchronously inside the tool call, blocking until it completes. There are also duplicate `addMessage` calls (once manually at top, once in `onFinish`). The `executionMode` flag is unnecessary complexity. The orchestrator system prompt is muddled — it simultaneously tries to be a general assistant and force a tool call.

**Changes:**

- Remove the entire `runAutonomousWorkflowTool` tool that calls `runAutonomousWorkflow(...)` and awaits it. Replace it with a non-blocking `startWorkflow` tool that (a) creates the agent run record via `createAgentRun`, (b) fires `runAutonomousWorkflow(...)` without awaiting (fire-and-forget with `.catch(console.error)`), and (c) immediately returns `{ runId: agentRun.id, status: "started", message: "Workflow initiated" }`.

- Remove the `executionMode` parameter from the request body parsing and all branching logic that depends on it (`if (executionMode !== "autonomous")`). Everything is always autonomous.

- Remove the manual `addMessage` call at the top of the route for the user message. It is redundant — keep only the one in `onFinish`. Alternatively keep only the top one and remove it from `onFinish`; pick one location.

- Remove the `toolSystemHeader` string and the `sharedStreamConfig` object. Inline the config directly into the single `streamText` call.

- Replace the orchestrator system prompt with a clean, minimal version: the model's job is to greet the user, clarify if needed, and call `startWorkflow` with the user's request. It should NOT claim to be writing files or doing coding work itself. Something like: *"You are a coding assistant. When the user wants code changes, new features, or bug fixes, call `startWorkflow` with the exact user request. After calling it, tell the user the workflow has started and they'll see live progress below. For conversational questions, answer directly without calling any tool."*

- Remove the `toolChoice: "auto"` override if the prompt is clear enough that the model will naturally decide. Or keep it but remove the `runAutonomousWorkflow` tool entirely from the tools map — replace with `startWorkflow`.

- Remove the `latestUserPrompt` extraction logic that tries to pull text from `lastMessage.parts`. The tool's `inputSchema` has a `prompt` field — the model will populate it from its understanding of the conversation, not from a manual extraction.

- The `convertToModelMessages(messages)` call is correct, keep it. The `getProject` ownership check is correct, keep it. The daily message limit check is correct, keep it.

- Remove the `body.config?.modelName` fallback — just use `body.model`. The `config.modelName` comes from the assistant-ui model context and adds confusion.

---

### 2. `/app/api/workflow/stream/[runId]/route.ts` — fix bugs and make it the primary progress channel

**Problem:** This SSE endpoint exists but has two type errors that will crash at runtime: `updatedRun.execution_summary` and `updatedRun.duration_ms` do not exist on the `AgentRun` type. The polling interval of 800ms is reasonable but the cleanup on abort needs to be verified. The `done` event payload references nonexistent fields.

**Changes:**

- Fix `updatedRun.execution_summary` → remove this field entirely from the done event or replace with `updatedRun.error_summary` (which does exist on the type) for failed runs.

- Fix `updatedRun.duration_ms` → compute it yourself: `const durationMs = Date.now() - new Date(updatedRun.created_at).getTime()`.

- Fix the `done` event payload. The `files` field fetches all project files which is unnecessary for the stream consumer — the consumer just needs `changedFiles`. Remove the `getProjectFiles` call from the done event. Instead just emit: `{ type: "done", success: updatedRun.status === "completed", runId: runId, error: updatedRun.error_summary ?? null, durationMs }`.

- Add a `heartbeat` event every 15 seconds to keep the connection alive through proxies: inside the interval, after polling for rows, emit `data: {"type":"heartbeat"}\n\n` if no rows were found and the run is still active.

- Add an `Access-Control-Allow-Credentials: true` header alongside the existing CORS header.

- Change `params` typing from `{ params: { runId: string } }` to `{ params: Promise<{ runId: string }> }` and `await params` to match Next.js 15 async params pattern (consistent with how other routes in this codebase do it).

- Add a max polling duration: if the run has been in a non-terminal state for more than 10 minutes, emit an error event and close the stream.

---

### 3. `/app/api/chat/workflow-status/route.ts` — demote to fallback/remove

**Problem:** This REST polling endpoint is now superseded by the SSE stream. The ChatPanel currently uses both this AND Supabase Realtime, creating three parallel systems for the same data.

**Changes:**

- Keep the route file but add a deprecation note. The frontend should stop calling it as its primary mechanism. It can remain as a "catch up" endpoint if the SSE connection drops and the client needs to recover state on reconnect.

- Alternatively, delete it entirely if the SSE endpoint's reconnect logic handles missed events via the `afterId` pattern (which it already does via `getProgressSince`).

---

### 4. `components/app/generation/ChatPanel.tsx` — major rewrite of the progress/status section

**Problem:** This file has five separate mechanisms for tracking workflow state, all fighting each other: (1) `liveWorkflowStatus` polled from `/api/chat/workflow-status`, (2) Supabase Realtime on `lc_agent_runs`, (3) Supabase Realtime on `lc_agent_tasks`, (4) Supabase Realtime on `lc_agent_progress`, (5) detection of the `runAutonomousWorkflow` tool output in `messages` via `autonomousPart`. The `sendAutomaticallyWhen` logic is fragile and the `onToolCall` has file operation handlers that should never be called in autonomous mode.

**Changes:**

- Remove the entire `liveWorkflowStatus` state variable, its `WorkflowLiveStatus` type definition (it's already defined in `lib/agent/workflow-status.ts`), the `fetchSnapshot` function, the `runChannel`/`taskChannel`/`progressChannel` Supabase Realtime subscriptions, and the entire `useEffect` block that sets them up (the ~80-line block starting with `const supabase = createSupabaseClient()`). This is the biggest cleanup.

- Add a new state variable: `const [currentRunId, setCurrentRunId] = useState<string | null>(null)`.

- Add a new state variable: `const [workflowEvents, setWorkflowEvents] = useState<WorkflowEvent[]>([])` where `WorkflowEvent` is a local type `{ type: string; node?: string; message?: string; level?: string; timestamp?: string }`.

- Add a `useEffect` that watches `currentRunId`. When it's non-null, create an `EventSource` pointing to `/api/workflow/stream/${currentRunId}`. On each message event, parse the JSON and dispatch to state: progress events append to `workflowEvents`, task_update events update a task list state, done events call `bumpPreviewRefreshVersion()`, call `syncProjectFilesFromServer(projectId, changedFiles)`, and set `currentRunId(null)`. Close the EventSource on cleanup.

- Replace the `sendAutomaticallyWhen` callback with a much simpler version or remove it entirely. The current logic tries to detect when tool outputs are ready and auto-resubmit, but with the new `startWorkflow` design the model just fires the tool and gives a reply — there's no need to auto-resubmit. Remove `sendAutomaticallyWhen` from the `useChat` config.

- In `onToolCall`, remove ALL of the direct file operation handlers: `createFile`, `patchFile`, `readFile`, `listDirectory`, `searchWorkspace`, `runCommand`, `restartDevServer`. These were for a mode where the orchestrator LLM directly modified files — that mode is gone. The only remaining tool that the orchestrator calls is `startWorkflow`. Handle it: extract `runId` from the result, call `setCurrentRunId(runId)`.

- The `autonomousPart` detection `useEffect` (the one that detects `tool-runAutonomousWorkflow` in `lastMessage.parts` and calls `syncProjectFilesFromServer`) should be removed. File sync is now handled by the SSE `done` event handler.

- Remove the `lastAutonomousSyncToken` ref — it was only used for the removed sync logic.

- Remove the `RESTART_REQUIRED_FILE_PATTERN` and `RUNTIME_PATH_RELOAD_PATTERN` constants and the logic that checks them — this also moves to the SSE done handler where you can do the same check on `changedFiles` from the done event.

- Remove the `hasAutoSubmitted`, `lastScannedLength`, `lastAutoSubmitSignature` refs.

- Remove the `WorkflowTaskView` and `WorkflowLiveStatus` local type definitions — import `WorkflowLiveStatus` from `lib/agent/workflow-status.ts` if still needed, otherwise remove entirely.

- Keep the `autoFixEnabled` toggle and its related `useEffect` that watches `terminalOutput` — that feature is independent and still valid.

- Keep the `ModelSelector` in the footer.

- Replace the `liveWorkflowStatus` JSX block (the big workflow status panel with task list, node timings, etc.) with a clean verbose progress display driven by `workflowEvents`. Design: show each progress event as a small line in the chat area — node name in a muted badge, then the message text. Something like a `<div className="workflow-progress-feed">` that maps over `workflowEvents` and renders `[pm_agent] Planning tasks...`, `[coder_agent] Writing src/components/Hero.tsx`, etc. This should feel like the chat is narrating what's happening in real time.

- The `liveWorkflowStatus && (...)` JSX block that renders the workflow panel — remove it entirely. Progress is now inline in the chat feed.

---

### 5. `lib/agent/run-autonomous-workflow.ts` — make it fire-and-forget safe

**Problem:** The function is currently always awaited. When the chat route calls it fire-and-forget, any unhandled promise rejection will be swallowed. The function also does its own `createAgentRun` internally, but the new `startWorkflow` tool needs the `runId` before firing the workflow. These two concerns need to be separated.

**Changes:**

- Split the function into two: (a) a `createWorkflowRun({ projectId, sessionId, userId, userPrompt })` function that just creates the `lc_agent_runs` record and returns `{ runId }`, and (b) the existing `runAutonomousWorkflow` which accepts `runId` as a parameter instead of creating it internally. The chat route's `startWorkflow` tool calls `createWorkflowRun` first (to get `runId` to return to the frontend), then fires `runAutonomousWorkflow({ ..., runId })` without awaiting.

- Add a top-level try/catch in `runAutonomousWorkflow` that calls `updateAgentRunStatus(agentRunId, "failed", { errorSummary: message })` if anything throws, so the SSE stream can detect the failure via the status check.

- Remove the `buildSummary` helper function that concatenates progress log strings — this was only used to save a summary to `lc_build_results.raw_output`. If still saving build results, just save the error list without the long prose summary.

---

### 6. `lib/agent/workflow-status.ts` — minor cleanup

**Problem:** The `WorkflowLiveStatus` type is also defined locally in `ChatPanel.tsx` (as `WorkflowLiveStatus` and `WorkflowTaskView`). This creates drift.

**Changes:**

- Ensure `WorkflowLiveStatus` and related types are exported from this file. They already are — just confirm the ChatPanel removes its local duplicate definitions and imports from here instead.

- The `getWorkflowStatus` function uses `getLatestAgentRunForSession` which queries by `projectId` AND `sessionId`. Confirm there's an index covering both columns in the migration SQL. There is: `idx_lc_agent_runs_session` covers `chat_session_id` but not the compound. Add a note in a comment that the query might be slow for projects with many sessions — or add the compound index in a new migration.

---

### 7. `lib/agent/graph.ts` — add SSE-friendly progress emission

**Problem:** The `withLiveStatus` wrapper calls `appendProgress` to write to `lc_agent_progress`. This is correct and is what the SSE endpoint polls. However, the progress messages are terse internal strings like `"PM Agent created task plan."`. They need to be more verbose and user-friendly since they will now be displayed directly in the chat.

**Changes:**

- In `pmAgentNode`, change the `progressLog` messages to be user-facing: instead of `"PM Agent created task plan."` → `"Planning phase complete. Created ${object.tasks.length} tasks to execute."` and include task descriptions in subsequent messages.

- In `coderAgentNode`, change progress messages to be verbose: `"Writing ${task.fileToCreate}..."` when a task starts, `"Finished ${task.fileToCreate}"` when done, `"Failed to write ${task.fileToCreate}: ${errorMessage}"` on error.

- In `verifierNode`, change messages: `"Verifying ${Object.keys(state.vfsSnapshot).filter(...).length} source files..."`, `"All checks passed."`, `"Found ${diagnostics.length} issues, routing to fix agent."`.

- In `importResolverNode`, change messages: `"Resolving ${filesToFix.length} files with broken imports..."`, `"Import resolution complete."`.

- In `dispatcherNode`, change messages: `"Dispatching: ${nextTask.description}"`.

- In `withLiveStatus`, ensure each node's progress messages include the current task description and file path when available, so the SSE consumer can show `[coder_agent] Writing components/HeroSection.tsx (task 3 of 7)`.

---

### 8. `lib/agent/nodes/pm-agent.ts` — improve task description quality for UI display

**Problem:** The PM agent creates tasks with descriptions like `"Create the HeroSection component"`. These descriptions are shown in the workflow progress UI, so they should be written to be user-readable.

**Changes:**

- Add to the PM agent system prompt: *"Task descriptions must be written for a non-technical user who is watching a progress feed. Write them as present-tense action statements: 'Building the hero section component', 'Adding pricing table styles', 'Connecting the contact form to the API'."*

- Add to the PM agent system prompt: *"fileToCreate must always be a relative path with no leading slash. Example: 'src/components/Hero.tsx' not '/src/components/Hero.tsx'."*

---

### 9. `lib/agent/nodes/coder-agent.ts` — no structural changes, prompt refinement only

**Problem:** The `FRONTEND_ENGINEER_PROMPT` says *"STRICTLY FORBIDDEN via `runCommand`: `npm run dev`..."* but `runCommand` is a tool in the DIRECT chat mode that no longer exists. In the LangGraph coder agent, the coder uses `createFile` and `patchFile` tools — it does not have `runCommand`. This instruction is confusing noise.

**Changes:**

- Remove the `runCommand`, `restartDevServer`, `listDirectory`, `searchWorkspace` references from the prompt section titled `TOOL & WORKFLOW RULES`. The coder agent only has `createFile` and `patchFile`.

- Remove the WebContainer-specific warning about port 5173. The coder agent runs server-side in Node.js and has no awareness of WebContainers.

- Keep all the design philosophy sections — they produce better output code.

---

### 10. `lib/prompts.ts` — split into two prompts

**Problem:** There is one monolithic `FRONTEND_ENGINEER_PROMPT`. It needs to serve the coder agent. A separate, short orchestrator prompt should exist for the chat route.

**Changes:**

- Rename `FRONTEND_ENGINEER_PROMPT` to `CODER_AGENT_PROMPT` and strip out the tool sections that reference tools the coder agent doesn't have (see item 9 above).

- Add a new export `ORCHESTRATOR_SYSTEM_PROMPT` with the clean orchestrator instructions (see item 1 above). Import and use this in `/api/chat/route.ts`.

---

### 11. `components/GenerationNew.tsx` — minor cleanup

**Problem:** The `useEffect` fires `bootContainer()` then `loadProject()` and on cleanup sets `activeProjectId: null`. This is fine. No structural changes needed here.

**Changes:**

- None required for the migration. Keep as-is.

---

### 12. `store/useIDEStore.ts` — add an action to handle SSE done events

**Problem:** The SSE `done` event handler in ChatPanel needs to call `syncProjectFilesFromServer` and `bumpPreviewRefreshVersion`, plus check if a dev server restart is needed. This logic currently lives scattered across ChatPanel. It should be in the store.

**Changes:**

- Add a new store action `handleWorkflowComplete(projectId: string, changedFiles: string[])` that: (1) calls `syncProjectFilesFromServer(projectId, changedFiles)`, (2) checks if any changed file matches `RESTART_REQUIRED_FILE_PATTERN`, and if so calls `restartDevServer("Config file changed by autonomous workflow")`, (3) calls `bumpPreviewRefreshVersion()`. Move `RESTART_REQUIRED_FILE_PATTERN` and `RUNTIME_PATH_RELOAD_PATTERN` from `ChatPanel.tsx` to `useIDEStore.ts`.

- The ChatPanel's SSE done handler then just calls `store.handleWorkflowComplete(projectId, changedFiles)` — single line.

---

### 13. New utility: `lib/sse-client.ts` (new file)

**Problem:** The ChatPanel will need to manage an SSE connection. This logic should be a clean hook rather than inline in a component.

**Changes:**

- Create `hooks/useWorkflowStream.ts` that exports `useWorkflowStream(runId: string | null)`. It returns `{ events: WorkflowEvent[], isComplete: boolean, error: string | null }`. Internally it creates an `EventSource`, listens for messages, parses them, and accumulates events into state. Cleans up on unmount or when `runId` changes to null. Uses `useCallback` and `useEffect` properly.

- Import and use this hook in `ChatPanel.tsx` instead of inline SSE management.

---

### 14. `app/api/workflow/stream/[runId]/route.ts` — fix the SSE event format to match what ChatPanel expects

**Problem:** The current implementation emits `data: {...}\n\n` but EventSource's `.onmessage` only fires for events without an `event:` field or with `event: message`. For named events like `progress`, `done`, `error`, the consumer needs `.addEventListener("progress", ...)`. Decide on one approach and be consistent.

**Changes:**

- Choose: use unnamed events (all `data: {...}\n\n` with a `type` field inside the JSON), and the client uses `.onmessage` to receive all of them and branches on `data.type`. This is simpler.

- Ensure every emitted chunk ends with `\n\n` (two newlines), not just `\n`. The current `enc` function uses `\n\n` — confirm this is consistent.

- Emit the following event types with these exact shapes:
  - `{ type: "progress", node: string, level: string, message: string, id: number, timestamp: string }`
  - `{ type: "heartbeat" }`
  - `{ type: "done", success: boolean, runId: string, durationMs: number, error: string | null }`
  - `{ type: "error", message: string }`

---

### 15. Remove dead files and dead code

- Remove the locally defined `WorkflowTaskView` and `WorkflowLiveStatus` types inside `ChatPanel.tsx` (lines ~35-60 of that file).

- Remove the `getAssistantText` and `looksLikeCompletionMessage` helper functions in `ChatPanel.tsx` — they were only used for the `sendAutomaticallyWhen` logic which is being removed.

- Remove the `DefaultChatTransport` import and its `body: { executionMode: "autonomous" }` — the `executionMode` field is being removed from the server.

- The `useAISDKRuntime` / `AssistantRuntimeProvider` / `ThreadPrimitive` / `ComposerPrimitive` infrastructure can stay since it powers the chat UI display, but the `useChat` transport body should be simplified to just `{ projectId, sessionId, model }`.

---

### Summary of what gets deleted vs what gets added

Deleted: the Supabase Realtime subscription block in ChatPanel (~80 lines), the `liveWorkflowStatus` state and all JSX that renders it (~60 lines of JSX), `sendAutomaticallyWhen` callback (~30 lines), `onToolCall` file operation handlers (createFile/patchFile/readFile/listDirectory/searchWorkspace/runCommand/restartDevServer cases — ~50 lines), `getAssistantText` and `looksLikeCompletionMessage` helpers, the `autonomousPart` detection useEffect, local duplicate types in ChatPanel, the blocking `runAutonomousWorkflow` tool in the chat route, `latestUserPrompt` extraction, `toolSystemHeader`, `sharedStreamConfig`, `executionMode` parsing.

Added: `hooks/useWorkflowStream.ts` (~40 lines), `startWorkflow` non-blocking tool in chat route (~20 lines), `createWorkflowRun` split function in `run-autonomous-workflow.ts`, `handleWorkflowComplete` store action (~15 lines), verbose progress messages throughout all graph nodes, `ORCHESTRATOR_SYSTEM_PROMPT` in `lib/prompts.ts`, SSE heartbeat in stream route, bug fixes for the two nonexistent field references in the stream route.