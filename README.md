# Let's Create

> **Describe a website. Watch AI build it — live.**

Let's Create is an AI-powered web IDE where you type a plain-English description of a website and a team of AI agents writes the React + Tailwind code for you, right inside your browser. You get a real code editor, a live preview, a terminal, and a chat panel — all in one screen.

---

## What It Does

1. **You describe what you want** — e.g. *"A SaaS landing page with pricing and a dark theme"*.
2. **An AI chat assistant talks it through with you**, then hands the request off to a background agent pipeline.
3. **The agents write all the code**, file by file, and verify it compiles cleanly.
4. **The result appears live** in the preview window inside the IDE, with all files yours to keep and edit.

---

## The Two Big Pieces

### 1 — The IDE (what you see in the browser)

The main IDE screen is a resizable layout with four panels:

| Panel | What it does |
|---|---|
| **Chat** | You talk to the AI here. It understands your request and decides whether to answer directly or kick off a code-generation workflow. |
| **File Explorer** | Browse every file the AI created or that you wrote yourself. |
| **Code Editor** | Monaco-based editor (same engine as VS Code). Click any file to view and edit it. |
| **Live Preview** | A real running dev server (Vite) boots inside the browser via WebContainers. Your site is instantly live, no deploys needed. |
| **Terminal** | See the raw dev-server output. |

The IDE state (open file, boot status, virtual file system, preview URL…) is all managed in a single Zustand store (`store/useIDEStore.ts`).

### 2 — The Agent Pipeline (what runs in the background)

When the AI decides code needs to change, it starts an autonomous multi-step workflow built with **LangGraph**. This pipeline has five nodes:

```
START → PM Agent → Dispatcher → Coder Agent → Verifier → END
                       ↑______________|
                   (loops until all tasks done)
```

| Node | Role |
|---|---|
| **PM Agent** | Acts like a tech lead. Reads your request + the existing file tree, then produces an ordered task list — one task per file to create or change. |
| **Dispatcher** | Picks the next task that is ready to run (respects dependencies between tasks) and hands it to the Coder Agent. |
| **Coder Agent** | Writes or patches a single file. It uses two tools: `createFile` and `patchFile`. It only sees the files it needs (scoped context). |
| **Verifier** | After all tasks are done, checks every TypeScript/JS file for syntax errors and broken imports using the TypeScript compiler. |
| **Import Resolver** | If the Verifier finds missing imports, this node fixes them — either by patching the import path or creating the missing file — then re-runs the Verifier. |

If verification still fails after 3 attempts, the pipeline stops and reports what went wrong.

---

## How a Request Flows End-to-End

```
Browser (Chat Panel)
  |
  |  POST /api/chat
  v
Chat Route (Next.js API)
  |  - Streams reply back to the UI
  |  - Calls startWorkflow tool
  v
createWorkflowRun()       <- writes a run record to Supabase, returns runId
  |
  |  (fire-and-forget via Next.js after())
  v
runAutonomousWorkflow()
  |  - Loads project files from Supabase into a snapshot object
  |
  v
LangGraph: PM Agent -> Dispatcher -> Coder -> Verifier ...
  |  - Each node writes progress messages back to Supabase in real-time
  |
  v
Changed files are saved back to Supabase
  |
  v
Browser polls /api/workflow/stream
  - Syncs new files into WebContainers -> dev server hot-reloads -> preview updates
```

---

## Project Structure at a Glance

```
app/
  (marketing)/        Landing page, pricing, blog, changelog, legal pages
  api/chat/           The main AI chat endpoint
  api/workflow/       Workflow status & progress streaming endpoint
  auth/               Login, sign-up, forgot password pages
  generation/         The IDE page (loads when you open a project)
  projects/           Dashboard — lists your past projects

components/
  app/generation/     IDE panels: ChatPanel, CodeEditor, FileExplorer,
                      PreviewWindow, TerminalPanel
  ProjectDashboard    Home screen with prompt input + project cards
  HeroInput           The "What are we building?" prompt box

lib/
  agent/              The entire LangGraph agent pipeline
    nodes/            pm-agent, dispatcher, coder-agent, verifier,
                      import-resolver
    graph.ts          Wires all nodes together
    state.ts          Shared state definition for the pipeline
  db/                 All Supabase database queries
  project-templates/  Starter templates (React+Vite, Vite+Bun)
  prompts.ts          System prompts for the AI agents
  ai.ts               AI provider setup (Google, OpenRouter, Moonshot)

store/
  useIDEStore.ts      Global Zustand store for all IDE state

supabase/
  migrations/         Database schema (SQL)
```

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Framework** | Next.js 16 (App Router) |
| **Language** | TypeScript |
| **Styling** | Tailwind CSS v4 |
| **UI Components** | shadcn/ui + Radix UI |
| **Animations** | Motion (Framer Motion) |
| **AI Chat** | Vercel AI SDK (streamText) |
| **AI Agents** | LangGraph (StateGraph) |
| **AI Providers** | OpenRouter, Google Gemini, Moonshot |
| **Code Editor** | Monaco Editor |
| **In-browser Runtime** | WebContainers API (runs Node.js in the browser) |
| **Terminal** | xterm.js |
| **Database & Auth** | Supabase (Postgres + Row Level Security) |
| **State Management** | Zustand |
| **Testing** | Vitest (unit + browser component tests) |

---

## Getting Started

### Prerequisites

- Node.js 20+
- A [Supabase](https://supabase.com) project
- At least one AI provider API key

### 1. Clone and install

```bash
git clone <repo-url>
cd lets-create
npm install
```

### 2. Set up environment variables

Copy `.env.template` to `.env.local` and fill in your values:

```env
NEXT_PUBLIC_SUPABASE_URL=<your supabase project url>
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<your supabase anon key>

GEMINI_API_KEY=           # Google Gemini
OPENROUTER_API_KEY=       # OpenRouter (access many models)
MOONSHOT_API_KEY=         # Moonshot AI (optional)
```

### 3. Run the database migrations

Follow the steps in [SUPABASE.md](./SUPABASE.md) to apply the schema to your Supabase project.

### 4. Start the dev server

```bash
npm run dev
```

Open http://localhost:3000, sign up, describe a website, and watch it build.

---

## Key Concepts Worth Knowing

**Virtual File System (VFS)** — The agent pipeline works on an in-memory snapshot of the project files (a simple object mapping file path to file content). Files only get written to the database once the whole pipeline finishes successfully.

**WebContainers** — The live preview does not use a remote server. It boots a real Node.js process directly inside the browser using the WebContainers API. This means the Vite dev server, hot-module replacement, and npm installs all happen locally in the browser tab.

**Project Templates** — New projects start from a template (`react-vite` by default, or `vite-bun-react-starter`). Templates define the starter files and how to install dependencies and start the dev server.

**Daily Message Limit** — The chat route enforces a configurable per-user daily message cap to control AI API costs.
