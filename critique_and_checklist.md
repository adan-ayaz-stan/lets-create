Here's my deep analysis of the current state of the codebase. Let me map the flow first, then give you the fresh checklist.Here's the full analysis and fresh checklist. Everything from the previous `critique_and_checklist.md` is implemented — the bugs are fixed, the 36 unit tests pass, the component tests are written. Below is what the codebase still needs.

---

## Fresh Analysis — What's Actually Wrong Now

### Critical Bugs

**[B2] `initIDE()` in `GenerationNew.tsx` has no error handler**
```typescript
const initIDE = async () => {
  await bootContainer()     // can throw
  await loadProject(...)    // can throw
}
initIDE()   // no .catch() — unhandled rejection
```
If `bootContainer` fails for any reason other than the isolation-error path (which it handles internally), the error silently becomes an unhandled promise rejection. The UI may freeze on "Booting..." with no feedback.
**Fix:** `initIDE().catch(err => { set({ bootStatus: "error" }); console.error(err) })`.

**[B3] `withLiveStatus` in `graph.ts` swallows node errors without updating run status**
If a wrapped node throws (after all LangGraph retries are exhausted), `withLiveStatus` propagates the throw upward. The `updateAgentRunStatus` call to mark the run as `"failed"` never fires for that specific node, because the error bypasses the post-node status update logic. The run stays in whatever status it was in (`"executing"`, `"planning"`, etc.) until the outer `runAutonomousWorkflow` try/catch eventually updates it.
**Fix:** Wrap the `await node(state)` call in a try/catch inside `withLiveStatus`. On throw, call `updateAgentRunStatus(state.agentRunId, "failed")` before re-throwing.

**[B4] Whole-graph retry in `run-autonomous-workflow.ts` duplicates DB writes**
`withExponentialBackoff` wraps `workflowGraph.invoke`. If the graph fails mid-run and retries from the start, every `appendProgress` call, `updateAgentTaskStatus` call, and `createAgentTasks` call from the first attempt has already written to the DB. The retry writes again, creating duplicate progress rows and task records with the same `agentRunId`.
**Fix:** Either remove the outer `withExponentialBackoff` wrapper (LangGraph node retries handle transient model errors already via `retryPolicy` on `pmAgent`) or clear the DB state before retrying, or at minimum de-duplicate on the `agentRunId + node + message` tuple.

---

### Missing Test Coverage

**[T1] `lib/agent/path-safety.ts` — zero tests**
`normalizeAndValidateVfsPath` is the sole security boundary preventing path traversal in the coder and import resolver. It has no test file. Add `path-safety.test.ts` covering: empty string, absolute paths (`/etc/passwd`, `C:\windows`), `..` segments, double-slash, Windows backslash, valid relative paths, and paths with leading `./`.

**[T2] `lib/agent/retry-utils.ts` — `isRetryableModelError` untested**
The keyword list is the only thing deciding whether a transient error is retried. Add tests for: `"429"`, `"503"`, `"rate limit"`, `"provider_unavailable"`, `"socket hang up"`, and a negative case (e.g. `"invalid schema"` should NOT retry).

**[T3] `app/api/chat/route.ts` — no tests**
This is the entry point for all user requests and runs three important side effects: rate limiting, `addMessage`, and `startWorkflow` tool fire-and-forget. Add unit tests (mock `createClient`, `getModel`, `getUserDailyMessageCount`) for: unauthenticated request returns 401, rate limit exceeded returns 429, missing fields returns 400, forbidden project returns 403, and happy path calls `addMessage`.

**[T4] `FileExplorer.component.test.tsx` — missing delete and directory tests**
The existing test only covers "new file creation". Add: (a) clicking the delete button on a file removes it from the tree and calls `deleteNode`, (b) clicking the "New Folder" button and typing a name creates a directory in the VFS.

**[T5] `workspace-flow.component.test.tsx` — no error state test**
The boot error state (`bootStatus: "error"`) renders a `PreviewStateOverlay` with "Boot Failed" messaging. This code path is untested. Add a test: set `bootStatus: "error"`, render `PreviewWindow`, assert the error message is visible.

**[T6] `TerminalPanel.component.test.tsx` — no clear/reset test**
The terminal clears when `terminalOutput === ""`. Add a test that first renders with output, then sets `terminalOutput: ""` in the store, and asserts the terminal content is cleared.

**[T7] `chat-panel.component.test.tsx` — no test for workflow section hidden when empty**
The workflow progress section only renders when `currentRunId` or `progressEvents.length > 0`. Add a test verifying that when `useWorkflowStream` returns `{ events: [], isComplete: false, error: null }` and no `currentRunId` is set, the workflow section is absent from the DOM.

---

### Configuration / Correctness Issues

**[C1] `config/app.config.ts` — `"google/gemini-3-pro"` does not exist**
This model ID is in `availableModels`. Selecting it will result in a runtime API error. Either remove it or replace it with a real model identifier (`"google/gemini-2.5-pro"` or similar).

**[C2] `app/(marketing)/page.tsx` — `/payment` link should be `/pricing`**
Two CTA buttons link to `/payment` (a route that doesn't exist in this app). They should link to `/pricing`.

**[C3] `README.md` — missing Playwright setup instructions**
Component tests require `npx playwright install chromium` before they run. Without this, `pnpm test:component` fails with a cryptic error. Add a "Getting Started" section to `README.md` documenting this prerequisite.

**[C4] `vitest.config.ts` — coverage thresholds not configured**
Coverage is enabled (`provider: "v8"`) but no `thresholds` are set. Tests can pass at 0% coverage without any CI gate failing. Add minimum thresholds (`statements: 70, branches: 60, functions: 70`) for `lib/agent/**` and `components/app/generation/**`.

**[C5] `lib/server.ts` — misleading comment claims "service_role"**
The comment at the top of `lib/db/queries.ts` says it uses a "service-role client" that "bypasses RLS safely". It does not — it uses `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, which is the anon/user-scoped key, and RLS applies to all writes. This comment could lead a developer to believe RLS is bypassed when it isn't, causing confusion about permissions. Fix the comment.

---

### Architecture / Design Issues

**[A1] Verifier uses `ts.transpileModule` (single-file), not `ts.createProgram` (cross-file)**
`ts.transpileModule` does not resolve imports across files — it only catches syntax errors and intra-file type issues. Cross-file type errors (wrong prop types, missing exports) are silently missed. This is a known, acceptable limitation but should be documented in a comment inside `verifier.ts` so future maintainers understand why some TypeScript errors pass verification.

**[A2] `withLiveStatus` awaits `appendProgress` serially for every log message**
For nodes that return several progress messages (like `pmAgentNode`), each is awaited one by one. Use `Promise.all(progressMessages.map(msg => appendProgress(...)))` to write them in parallel.

**[A3] `loadProject` resets `bootStatus: "booting"` even when WebContainer is already healthy**
When navigating between projects, `loadProject` immediately sets the status back to `"booting"`, which hides the preview and shows the boot animation. The boot animation implies the WebContainer is starting from scratch, but the container is already running — only the dev server is restarting. Use a distinct status (e.g. `"restarting"`) or the existing `isDevServerRestarting: true` flag to avoid this misleading flash.

**[A4] `terminalOutput` grows unboundedly in the store**
The `appendTerminal` action only appends, never truncates. Long-running sessions accumulate the entire terminal history in memory. Add a soft cap: when `terminalOutput.length > 50_000`, slice the oldest 25_000 characters before appending new content.

**[A5] `useIDEStore.getInitialState()` in `test/component.setup.ts` resets functions too**
`useIDEStore.setState(useIDEStore.getInitialState(), true)` replaces the entire store state including action functions with the initial values (which are the real implementations, not mocks). Individual tests that mock specific actions (like `createFile: vi.fn()`) using `setState` before the test runs will have those mocks correctly in place, but the setup's reset resets them back. Order dependency: the setup runs `afterEach`, so mocks set inside `beforeEach` are applied after the reset — this works. But it's fragile. Document this ordering assumption explicitly in `component.setup.ts`.

---

## Implementation Checklist for the Coding Agent

Ordered by priority — bugs first, then tests, then config, then architecture.

### Phase 1 — Critical Bug Fixes

- [ ] **[B1]** Rename `proxy.ts` → `middleware.ts` at project root. Verify auth works by testing a request to `/projects` without a session.
- [ ] **[B2]** Add `.catch()` to `initIDE()` call in `GenerationNew.tsx`. On catch, call `useIDEStore.setState({ bootStatus: "error" })`.
- [ ] **[B3]** In `graph.ts > withLiveStatus`, wrap `await node(state)` in a try/catch. On throw, if `state.agentRunId` exists, call `updateAgentRunStatus(state.agentRunId, "failed")` before re-throwing.
- [ ] **[B4]** Remove the `withExponentialBackoff` wrapper around `workflowGraph.invoke` in `run-autonomous-workflow.ts`. Rely on the existing `retryPolicy` on the `pmAgent` node and the node-level `withExponentialBackoff` inside each agent node instead.

### Phase 2 — Missing Tests

- [ ] **[T1]** Create `lib/agent/path-safety.test.ts`. Cover: empty string, `/absolute`, `C:\windows`, `../traversal`, `./dot`, `a//b`, `a/./b`, backslash, and a valid `src/components/Hero.tsx`.
- [ ] **[T2]** Create `lib/agent/retry-utils.test.ts`. Test `isRetryableModelError` against all keywords in the list. Test `withExponentialBackoff`: verify it retries exactly `maxAttempts` times and stops on a non-retryable error.
- [ ] **[T3]** Create `app/api/chat/route.test.ts`. Mock `@/lib/server`, `@/lib/db/queries`, and `@/lib/ai`. Test 401, 429, 400, 403, and the happy-path tool invocation.
- [ ] **[T4]** Add to `FileExplorer.component.test.tsx`: test deleting a file via the delete button; test creating a directory via the folder button.
- [ ] **[T5]** Add to `workspace-flow.component.test.tsx`: test `bootStatus: "error"` renders the "Boot Failed" overlay text in `PreviewWindow`.
- [ ] **[T6]** Add to `TerminalPanel.component.test.tsx`: render with output, then set `terminalOutput: ""` in store, assert terminal host element is empty.
- [ ] **[T7]** Add to `chat-panel.component.test.tsx`: assert the workflow progress section (`"Workflow running"` text) is not in the DOM when `events: []` and no `currentRunId`.

### Phase 3 — Configuration Fixes

- [ ] **[C1]** Remove `"google/gemini-3-pro"` from `availableModels` in `config/app.config.ts` and its entry in `modelDisplayNames`.
- [ ] **[C2]** Find both occurrences of `href="/payment"` in `app/(marketing)/page.tsx` and change to `href="/pricing"`.
- [ ] **[C3]** Add a "Development setup" section to `README.md` with: `pnpm install`, `npx playwright install chromium`, `pnpm test`, `pnpm test:component`.
- [ ] **[C4]** Add coverage thresholds to `vitest.config.ts` under the `coverage` key: `thresholds: { statements: 70, branches: 60, functions: 70, lines: 70 }`.
- [ ] **[C5]** Fix the misleading comment in `lib/db/queries.ts` — change "service_role client" to "user-session-scoped client (anon key, RLS applies)".

### Phase 4 — Architecture Improvements

- [ ] **[A1]** Add a comment block to `verifierNode` in `lib/agent/nodes/verifier.ts` explaining that `ts.transpileModule` is single-file only and cross-file type errors are not caught.
- [ ] **[A2]** In `graph.ts > withLiveStatus`, replace the serial `for...of` loop that awaits each `appendProgress` with `await Promise.all(progressMessages.map(...))`.
- [ ] **[A3]** In `store/useIDEStore.ts > loadProject`, change the status reset to use `isDevServerRestarting: true` instead of `bootStatus: "booting"` when the WebContainer is already in `"ready"` state. Only set `bootStatus: "booting"` if `bootStatus !== "ready"`.
- [ ] **[A4]** In `store/useIDEStore.ts > appendTerminal`, add a length cap: if `state.terminalOutput.length > 60_000`, take only the last 30_000 characters before appending new text.
- [ ] **[A5]** Add a comment to `test/component.setup.ts` explaining that `beforeEach` mocks applied in tests run after `afterEach` resets, so mock setup in `beforeEach` is safe but must not be relied upon inside `afterEach` cleanup.