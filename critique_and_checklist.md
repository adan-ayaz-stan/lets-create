# Autonomous Agent System — Critique & Implementation Checklist

> Deep-dive analysis of `lib/agent/**` and `components/app/generation/**`.  
> All 36 unit tests currently **pass**. The focus below is what is _wrong_, _missing_, or _fragile_.

---

## 1. System Architecture — Current State

```
START → pmAgent → dispatcher ──(currentTaskId?)──► coderAgent → dispatcher (loop)
                                    └──(null)────► verifier
                                                       │
                                          (success) ──► END
                                          (unresolved-import) ──► importResolver → verifier
                                          (other error) ──► pmAgent  ← ⚠️ infinite loop risk
```

### 1.1 Critical Bugs

| #   | Location                     | Issue                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| --- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B1  | `graph.ts > verifyRouting`   | On any non-import error the verifier routes back to `pmAgent`. This re-runs the planner and **re-generates the entire task list**, _overwriting_ `completedTasks`. The workflow can loop indefinitely until `fixAttempts >= 3`, but `fixAttempts` is only incremented inside `verifierNode`—and verifier sets it to `1` every time, not `state.fixAttempts + 1`. If the same error repeats, `fixAttempts` never reaches 3. **This is an infinite loop.**                                                                                                                  |
| B2  | `verifier.ts L199,L223,L251` | `fixAttempts` is set to the _literal value_ `1` every time, not `state.fixAttempts + 1`. The routing guard `state.fixAttempts >= 3` therefore never trips on repeated verifier passes after the first fix cycle.                                                                                                                                                                                                                                                                                                                                                          |
| B3  | `graph.ts > withLiveStatus`  | The `taskDbIds` merge (`mergedTaskDbIds`) is computed inside the wrapper but **returned unchanged from `update`**. DB task status syncing works, but the merged map is never propagated back into state—it is only used locally within that invocation. However, because `taskDbIds` is in `AgentState` as a plain record (not reducer), LangGraph will replace it with the node's partial return value, which only contains the delta. Any subsequent node re-reading `state.taskDbIds` will see **only what that node emitted**, losing prior entries from other nodes. |
| B4  | `dispatcher.ts L20-24`       | `taskNumber` is calculated as `completedCount + 1`. But `completedTasks` only contains tasks that _completed via coderAgent_. If coder fails a task it still adds it to `completedTasks` with `status: "failed"`. So a failed task counts toward `completedCount`, and the dispatched task number shown to the user can be off.                                                                                                                                                                                                                                           |

---

### 1.2 Design Weaknesses

| #   | Location                     | Issue                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| --- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| D1  | `graph.ts`                   | `verifyRouting` returns `"pmAgent"` for non-import errors. This is intentional (re-plan after failure) but has no mechanism to avoid repeating the exact same plan. The PM agent has no awareness of previously failed attempts, so it will generate the same tasks again.                                                                                                                                                                                                                                                                                                                             |
| D2  | `coder-agent.ts`             | The `createFile` tool inserts directly into `nextSnapshot` with no path sanitization. The model could write to `../../etc/passwd` or any other path.                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| D3  | `import-resolver.ts`         | `extractMissingImportSpecifiers` parses specifiers using a regex on the error _message_ string, not the original error's structured data. If the verifier error message format ever changes, the extractor silently produces no specifiers, and the resolver halts with "no changes needed" instead of fixing imports.                                                                                                                                                                                                                                                                                 |
| D4  | `pm-agent.ts L59`            | `dependsOn: []` is hardcoded when creating DB tasks. The actual graph-level dependency chain is never persisted to the DB, so the DB task records have no dependency relationships. This is acceptable as a simplification, but it means the dashboard task dependency view is incorrect.                                                                                                                                                                                                                                                                                                              |
| D5  | `run-autonomous-workflow.ts` | The outer `try/catch` (line 244) catches errors from `updateAgentRunStatus` itself, but then calls `updateAgentRunStatus` and `appendProgress` _again_ inside the outer catch block—both of which can also throw. These secondary calls are wrapped in `try/catch` but any thrown errors there are only logged to `console.error`, not surfaced in the returned payload. The test for this ("`top-level crash`") passes only because the mock never throws. In production, a down DB would silently swallow the error without setting `result.progressLog` to include details from secondary failures. |

---

### 1.3 Missing Test Coverage

#### Unit Tests (`lib/agent/**/*.test.ts`)

| #   | File                              | Missing Case                                                                                                                                                                                                                     |
| --- | --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| U1  | `verifier.test.ts`                | No test for the `fixAttempts` accumulation bug (B2). Needs a test proving verifier increments from `state.fixAttempts`, not hard-coding 1.                                                                                       |
| U2  | `verifier.test.ts`                | No test for `@/` alias import resolution (e.g., `import X from '@/lib/utils'`). The verifier's `resolveImportCandidates` supports it but it's untested.                                                                          |
| U3  | `verifier.test.ts`                | No test for `../` parent-directory import resolution.                                                                                                                                                                            |
| U4  | `verifier.test.ts`                | No test for `index.ts` barrel imports (e.g., `import X from './components'` resolved to `./components/index.ts`).                                                                                                                |
| U5  | `dispatcher.test.ts`              | No test for when a previously-failed task is in `completedTasks`—the `taskNumber` counter bug (B4) is undetected.                                                                                                                |
| U6  | `dispatcher.test.ts`              | No test for multiple independent pending tasks at the same layer (no `dependsOn`). Which one gets dispatched? Is ordering stable?                                                                                                |
| U7  | `pm-agent.test.ts`                | No test verifying the `executionLayer` value is based on topological depth, not just array index. Currently `index` is used; for tasks with `dependsOn` arrays that are deeper than one level, this is wrong.                    |
| U8  | `pm-agent.test.ts`                | No test for what happens if the model returns an empty `tasks: []` array. `createAgentTasks` would be skipped (correct), but the returned `progressLog` still says "Created 0 task(s)".                                          |
| U9  | `coder-agent.test.ts`             | No test confirming progress log is correct when **both** `createFile` and `patchFile` are called in the same task execution.                                                                                                     |
| U10 | `coder-agent.test.ts`             | No test for the `filesToRead` context injection (i.e., that the system prompt contains the contents of files listed in `task.filesToRead`). This is the primary mechanism for giving the coder context but is entirely untested. |
| U11 | `import-resolver.test.ts`         | No test for the `patchFile` tool path within the resolver (it's tested for coder but not for resolver).                                                                                                                          |
| U12 | `graph.test.ts`                   | No test for the `B1` infinite loop scenario where a non-import task fails repeatedly.                                                                                                                                            |
| U13 | `graph.test.ts`                   | No test confirming `fixAttempts >= 3` actually terminates the loop.                                                                                                                                                              |
| U14 | `graph.test.ts`                   | No test verifying `taskDbIds` are correctly accumulated across PM → Dispatcher → Coder node boundaries (the B3 merge bug).                                                                                                       |
| U15 | `run-autonomous-workflow.test.ts` | No test for when `getProjectFiles` throws (DB down before graph starts).                                                                                                                                                         |
| U16 | `run-autonomous-workflow.test.ts` | No test validating `durationMs` is a reasonable positive number.                                                                                                                                                                 |
| U17 | `workflow-status.test.ts`         | No test for a run in `"executing"` status (tests cover `"verifying"` and `"failed"`).                                                                                                                                            |
| U18 | `workflow-status.test.ts`         | No test for `status: "completed"` returning `status: "done"` in the payload shape.                                                                                                                                               |

#### Component Tests (`components/app/generation/*.component.test.tsx`)

| #   | File                                | Missing Case                                                                                                                                                                                                                                         |
| --- | ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C1  | `chat-panel.component.test.tsx`     | Line 137 asserts `"Workflow complete"` is visible when `isComplete: false`. This assertion is **wrong** and will fail in a real browser run — the text only shows when the stream is complete. This is a false-positive test that needs to be fixed. |
| C2  | `chat-panel.component.test.tsx`     | No test for the case when `isComplete: true` (stream finished).                                                                                                                                                                                      |
| C3  | `chat-panel.component.test.tsx`     | No test for `autoFixEnabled: false` — confirming that `sendMessage` is NOT called when auto-fix is disabled.                                                                                                                                         |
| C4  | `chat-panel.component.test.tsx`     | No test verifying the initial messages passed via `initialMessages` prop are rendered in the thread.                                                                                                                                                 |
| C5  | `workspace-flow.component.test.tsx` | No test for editing a file in the code editor and verifying the store `vfs` is updated.                                                                                                                                                              |
| C6  | `workspace-flow.component.test.tsx` | No test for the "boot" state — what shows when `bootStatus !== 'ready'`.                                                                                                                                                                             |
| C7  | No file                             | No component test for `FileExplorer` creating a new file via the UI and verifying it appears in the tree.                                                                                                                                            |
| C8  | No file                             | No component test for `TerminalPanel` rendering output from `useIDEStore.terminalOutput`.                                                                                                                                                            |

---

## 2. Implementation Checklist

Work items are ordered by priority: **Bugs first → Missing unit tests → Missing component tests → Enhancements.**

### Phase 1 — Bug Fixes (do first)

- [x] **[B2-FIX]** `lib/agent/nodes/verifier.ts`  
      Replace all three `fixAttempts: 1` literals with `fixAttempts: state.fixAttempts + 1`.

- [x] **[B1-FIX]** `lib/agent/graph.ts > verifyRouting`  
      Guard against infinite looping: change `state.fixAttempts >= 3` to check the _updated_ fixAttempts value returned by verifier (not the stale state). Or read from `lastResult.attempt >= 3` which is set from the verifier.

- [x] **[B4-FIX]** `lib/agent/nodes/dispatcher.ts`  
      Change `taskNumber` to count only `"done"` tasks (not `"failed"` tasks) from `completedTasks`.

- [x] **[B3-FIX]** `lib/agent/graph.ts > withLiveStatus`  
      The `taskDbIds` merged map must be written back into the update returned by `withLiveStatus`, so the accumulated map is persisted in state across all nodes.

---

### Phase 2 — Unit Test Coverage Gaps

- [x] **[U1]** `verifier.test.ts` — Add test: `fixAttempts` in result is `state.fixAttempts + 1`, not a constant 1.
- [x] **[U2]** `verifier.test.ts` — Add test: `@/lib/utils` alias resolves correctly when the file exists in the snapshot.
- [x] **[U3]** `verifier.test.ts` — Add test: `../components/Button` parent-relative import resolves.
- [x] **[U4]** `verifier.test.ts` — Add test: barrel index import `./components` resolves to `./components/index.tsx`.
- [x] **[U5]** `dispatcher.test.ts` — Add test: `taskNumber` is not inflated by failed tasks in `completedTasks`.
- [x] **[U6]** `dispatcher.test.ts` — Add test: two independent leaf tasks both pending — first one (by array order) is dispatched.
- [x] **[U7]** `pm-agent.test.ts` — Add test: 3-level deep dependency chain produces correct `executionLayer` values (0, 1, 2).
- [x] **[U8]** `pm-agent.test.ts` — Add test: empty task list from model → `createAgentTasks` not called, `progressLog` says "Created 0 task(s)".
- [x] **[U9]** `coder-agent.test.ts` — Add test: both `createFile` and `patchFile` called in one run — progress log summary counts both correctly.
- [x] **[U10]** `coder-agent.test.ts` — Add test: `filesToRead` files are injected into system prompt — inspect the `generateText` call args using `vi.mocked`.
- [x] **[U11]** `import-resolver.test.ts` — Add test: resolver uses `patchFile` to fix an import path.
- [x] **[U12]** `graph.test.ts` — Add test: verifier fails twice with a non-import error, routes back to `pmAgent` and then terminates after max attempts.
- [x] **[U13]** `graph.test.ts` — Add test: `fixAttempts >= 3` path correctly routes to `END`, not into another loop.
- [x] **[U14]** `graph.test.ts` — Add test: `taskDbIds` map from `pmAgent` is visible in later `coderAgent` call — confirm `updateAgentTaskStatus` is called with DB IDs, not graph IDs.
- [x] **[U15]** `run-autonomous-workflow.test.ts` — Add test: `getProjectFiles` throws → `runAutonomousWorkflow` returns `success: false` with meaningful error.
- [x] **[U16]** `run-autonomous-workflow.test.ts` — Add: assert `result.durationMs > 0` in success path.
- [x] **[U17]** `workflow-status.test.ts` — Add test: run with `status: "executing"` maps to `status: "running"` in output.
- [x] **[U18]** `workflow-status.test.ts` — Add test: run with `status: "completed"` maps to `status: "done"`.

---

### Phase 3 — Component Test Fixes & Coverage

- [x] **[C1-FIX]** `chat-panel.component.test.tsx L137`  
      The assertion `expect.element(page.getByText("Workflow complete")).toBeVisible()` is wrong because `isComplete: false` is mocked. Change mock to `isComplete: true` for this test, or split the test.

- [x] **[C2]** `chat-panel.component.test.tsx` — Add test: when `isComplete: true` the "Workflow complete" badge/text appears.

- [x] **[C3]** `chat-panel.component.test.tsx` — Add test: `autoFixEnabled: false` + terminal errors → `sendMessage` is **never** called.

- [x] **[C4]** `chat-panel.component.test.tsx` — Add test: `initialMessages` prop is rendered — the message text from the first initial message is visible in the thread.

- [x] **[C5]** `workspace-flow.component.test.tsx` — Add test: type into the code editor → `useIDEStore.vfs[path].content` updated after change.

- [x] **[C6]** `workspace-flow.component.test.tsx` — Add test: when `bootStatus !== "ready"` a loading or placeholder state is rendered.

- [x] **[C7]** Create `FileExplorer.component.test.tsx` — Add test: creating a new file via the UI populates the file tree with the new entry.

- [x] **[C8]** Create `TerminalPanel.component.test.tsx` — Add test: `useIDEStore.terminalOutput` string is rendered in the terminal panel.

---

### Phase 4 — Enhancements & Hardening

- [x] **[E1]** `coder-agent.ts` + `import-resolver.ts`  
      Sanitize file paths in `createFile` and `patchFile` tool execute functions to prevent path traversal attacks (reject any `..`, absolute paths, or paths outside the VFS root).

- [x] **[E2]** `graph.ts > verifyRouting → "pmAgent"` branch  
      Pass a summary of previous failures into state so the PM agent can see what went wrong and avoid re-planning the same broken approach.

- [x] **[E3]** `import-resolver.ts > extractMissingImportSpecifiers`  
      Replace regex-over-message-string approach with structured error data from the verifier. Add an `importSpecifier` field to the verifier's error schema and use that directly.

- [x] **[E4]** `lib/agent/test-utils.ts`  
      Add a `createMockTask` helper so individual tests don't need to repeat the full task object structure in every `it()` block.

- [x] **[E5]** `test/component.setup.ts`  
      The setup file only clears `document.body`. Consider also calling `useIDEStore.setState({...defaultState})` (or a dedicated `resetIDEStore()` helper) to guarantee Zustand state isolation between component tests.

---

## 3. Test Infrastructure Notes

| Item                      | Current State                                           | Recommendation                                                                                                       |
| ------------------------- | ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Unit runner               | Vitest Node environment, 36 tests pass                  | ✅ Good                                                                                                              |
| Component runner          | Vitest Browser (Playwright/Chromium)                    | Requires Playwright installed in CI. Make sure `npx playwright install chromium` is part of CI setup.                |
| Mocking strategy          | All external I/O (DB, AI SDK) is mocked at module level | ✅ Clean. Avoid partial mocks.                                                                                       |
| `as never` casts in tests | Used extensively in mocks                               | Acceptable shortcut but hides type drift. Consider using `satisfies` or proper return types for mock data.           |
| `vitest-browser-react`    | Used for component tests                                | ✅ Correct choice for WebContainer-dependent components.                                                             |
| Coverage configuration    | Not configured                                          | Add `coverage: { provider: 'v8', include: ['lib/agent/**', 'components/app/generation/**'] }` to `vitest.config.ts`. |
