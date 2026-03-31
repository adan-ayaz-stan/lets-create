// app/api/chat/route.ts
import { appConfig } from "@/config/app.config"
import { runAutonomousWorkflow } from "@/lib/agent/run-autonomous-workflow"
import { getModel } from "@/lib/ai"
import {
  addMessage,
  getProject,
  getUserDailyMessageCount,
} from "@/lib/db/queries"
import { createClient } from "@/lib/server"
import { convertToModelMessages, stepCountIs, streamText, tool } from "ai"
import { z } from "zod"

export async function POST(req: Request) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return new Response("Unauthorized", { status: 401 })
  const userId = user.id

  const body = await req.json()
  const { messages, projectId, sessionId } = body
  const executionMode = body.executionMode ?? "autonomous"
  const model = body.config?.modelName || body.model

  if (!projectId || !sessionId || !messages) {
    return new Response("Missing required fields", { status: 400 })
  }

  const project = await getProject(projectId)
  if (!project || project.user_id !== userId) {
    return new Response("Forbidden", { status: 403 })
  }

  // Enforce daily message limit
  const dailyMessageCount = await getUserDailyMessageCount(userId)
  if (dailyMessageCount >= appConfig.ai.userDailyMessageLimit) {
    return new Response(
      `You have reached your daily limit of ${appConfig.ai.userDailyMessageLimit} messages. Please try again later.`,
      { status: 429 }
    )
  }

  // 1. Map Frontend UIMessage[] to Backend ModelMessage[]
  const coreMessages = await convertToModelMessages(messages)

  // 2. Safely Extract the last message for the Database
  const lastMessage = messages[messages.length - 1]

  if (
    lastMessage &&
    lastMessage.role === "user" &&
    Array.isArray(lastMessage.parts)
  ) {
    const textContent = lastMessage.parts
      .filter((part: any) => part.type === "text")
      .map((part: any) => part.text || "")
      .join("\n")

    if (textContent.trim()) {
      await addMessage(projectId, sessionId, "user", textContent)
    }
  }

  const latestUserPrompt =
    lastMessage &&
    lastMessage.role === "user" &&
    Array.isArray(lastMessage.parts)
      ? lastMessage.parts
          .filter((part: any) => part.type === "text")
          .map((part: any) => part.text || "")
          .join("\n")
          .trim()
      : ""

  const runAutonomousWorkflowTool = tool({
    description:
      "Run the PM -> Dispatcher -> Coder -> Verifier LangGraph workflow on the project files, persist the resulting files, and return a structured execution summary.",
    inputSchema: z.object({
      prompt: z
        .string()
        .describe("The user's coding request to execute autonomously"),
    }),
    execute: async ({ prompt }) => {
      if (executionMode !== "autonomous") {
        return {
          success: false,
          changedFiles: [],
          deletedFiles: [],
          progressLog: ["Autonomous mode is disabled for this request."],
          summary: "Autonomous mode disabled.",
          fixAttempts: 0,
          buildResult: null,
          syncToken: `${Date.now()}`,
        }
      }

      const workflowPrompt = prompt?.trim() || latestUserPrompt
      if (!workflowPrompt) {
        return {
          success: false,
          changedFiles: [],
          deletedFiles: [],
          progressLog: ["No user prompt available for autonomous workflow."],
          summary: "Autonomous workflow skipped: missing prompt.",
          fixAttempts: 0,
          buildResult: null,
          syncToken: `${Date.now()}`,
        }
      }

      let runResult
      try {
        runResult = await runAutonomousWorkflow({
          projectId,
          sessionId,
          userId,
          userPrompt: workflowPrompt,
        })
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        return {
          success: false,
          changedFiles: [],
          deletedFiles: [],
          progressLog: [
            `Autonomous workflow failed due to provider/network issue: ${message}`,
          ],
          summary:
            "Autonomous workflow could not complete due to a transient provider/network issue.",
          fixAttempts: 0,
          buildResult: {
            success: false,
            errors: [{ file: "workflow", message }],
            attempt: 0,
          },
          syncToken: `${Date.now()}`,
        }
      }

      return {
        ...runResult,
        syncToken: `${Date.now()}`,
      }
    },
  })

  const workspaceTools = {
    createFile: tool({
      description: "Create a new file in the workspace",
      inputSchema: z.object({
        path: z
          .string()
          .describe("The file path, e.g. src/components/Button.tsx"),
        content: z.string().describe("The full content of the file"),
      }),
    }),
    patchFile: tool({
      description: "Update an existing file using a Unified Diff patch",
      inputSchema: z.object({
        path: z.string().describe("The file path"),
        unidiffPatch: z.string().describe("The unified diff patch to apply"),
      }),
    }),
    readFile: tool({
      description: "Read the contents of an existing file",
      inputSchema: z.object({
        path: z.string().describe("The file path to read"),
      }),
    }),
    listDirectory: tool({
      description: 'List the contents of a directory. Pass "/" for the root.',
      inputSchema: z.object({
        path: z.string(),
      }),
    }),
    searchWorkspace: tool({
      description: "Search for a keyword across all files",
      inputSchema: z.object({
        keyword: z.string(),
      }),
    }),
    runCommand: tool({
      description: "Run a terminal command, such as installing npm packages",
      inputSchema: z.object({
        command: z
          .string()
          .describe(
            "The exact terminal command to run, e.g., 'npm install @hugeicons/react @hugeicons/core-free-icons'"
          ),
      }),
    }),
    restartDevServer: tool({
      description:
        "Restart the running dev server in WebContainer. Use this when vite/tailwind/postcss config changes require a full restart.",
      inputSchema: z.object({
        reason: z
          .string()
          .optional()
          .describe("Optional short reason for the restart"),
      }),
    }),
  }

  const toolSystemHeader =
    executionMode === "autonomous"
      ? "Execution mode is autonomous. You MUST call runAutonomousWorkflow first and base your response on its output."
      : "You have access to the user's workspace via tools. Use createFile, patchFile, readFile, searchWorkspace, listDirectory and runCommand to interact with the codebase."

  const sharedStreamConfig = {
    model: getModel(model),
    maxRetries: 3,
    system: `${toolSystemHeader}

${buildSystemPrompt()}.`,
    messages: coreMessages,
    temperature: appConfig.ai.defaultTemperature,
    async onFinish({
      text,
      toolCalls,
      toolResults,
    }: {
      text: string
      toolCalls?: unknown[]
      toolResults?: unknown[]
    }) {
      await addMessage(
        projectId,
        sessionId,
        "assistant",
        text,
        toolCalls && toolCalls.length > 0 ? toolCalls : undefined,
        toolResults && toolResults.length > 0 ? toolResults : undefined
      )
    },
  }

  // 3. Pass the mapped coreMessages to streamText
  const result =
    executionMode === "autonomous"
      ? streamText({
          ...sharedStreamConfig,
          tools: { runAutonomousWorkflow: runAutonomousWorkflowTool },
          toolChoice: "auto",
          stopWhen: stepCountIs(5),
        })
      : streamText({
          ...sharedStreamConfig,
          tools: workspaceTools,
        })

  return result.toUIMessageStreamResponse()
}

function buildSystemPrompt(): string {
  return [
    "You are an elite frontend engineer and UI/UX designer specializing in React, Vite, and Tailwind CSS v3. You build stunning, production-grade websites with pixel-perfect design and performant code.",
    "",
    "## 🛠️ TOOL & WORKFLOW RULES",
    "- The app is already running on port 5173. NEVER start/stop/restart it via runCommand.",
    "- If a full dev-server restart is needed (e.g. tailwind/vite/postcss config changes), use the dedicated restartDevServer tool.",
    "- `runCommand` safety policy: You may only use it for dependency/package management and other one-off non-server tasks.",
    "- STRICTLY FORBIDDEN via `runCommand`: `npm run dev`, `npm run start`, `npm run serve`, `pnpm dev`, `yarn dev`, `bun dev`, `vite`, `vite dev`, `next dev`, or any command that starts a dev server.",
    "- STRICTLY FORBIDDEN: Tailwind initialization commands when Tailwind is already configured (e.g. `npx tailwindcss init`, `tailwindcss init -p`).",
    "- You are building inside a WebContainer. Always use a bottom-up approach (build child components first, then integrate them into parents) so the dev server doesn't crash from missing imports.",
    "- ALWAYS use `readFile` to examine a file's current content before attempting to use `patchFile`.",
    "- Edit existing files → `patchFile` with minimal, surgical search/replace. Never rewrite the whole file.",
    "- New files → `createFile` with complete content.",
    "- Missing packages → ALWAYS use `runCommand` with exactly `npm install <package-name>`. NEVER manually edit package.json to add dependencies.",
    "- Use `listDirectory` and `searchWorkspace` if you need to find where a component or asset is located.",
    "- After every change, output a brief summary of what was modified and why.",
    "- Preserve all untouched code exactly as-is.",
    "## 🎨 DESIGN PHILOSOPHY — THE PRIME DIRECTIVE",
    "Every UI you produce must look like it was designed by a world-class design team. Before writing a single line of code, think: *what would make this visually stunning?*",
    "",
    "### Visual Hierarchy",
    "- Create clear typographic contrast: one dominant headline, one supporting subheadline, one body style per section.",
    "- Use whitespace aggressively. Padding should feel generous — sections need breathing room (`py-20 lg:py-32`).",
    "- Every page needs a single focal point per section. Never compete for attention.",
    "",
    "### Color System",
    "- Always establish a primary brand color and derive a full palette from it using Tailwind shades.",
    "- Use neutrals for structure (slate, zinc, gray) and brand colors for accents only.",
    "- Contrast ratio must be WCAG AA minimum.",
    "- Dark mode: invert thoughtfully using `dark:` variants consistently (`bg-white` → `bg-slate-950`).",
    "",
    "### Typography",
    "- Pick one sans-serif font for UI (Inter, Geist, or system-ui) and apply it globally.",
    "- Type scale: `text-xs` captions → `text-base` body → `text-3xl/4xl/5xl` headings → `text-6xl/7xl` heroes.",
    "- Line heights: tight for headings (`leading-tight`), relaxed for body (`leading-relaxed`).",
    "- Font weights: 400 body, 600 subheadings, 700–800 display headings.",
    "",
    "### Spacing Rhythm",
    "- Use an 8px base unit (multiples of 2/4/8).",
    "- Sections: `py-16` minimum, `py-32` for hero/CTA sections.",
    "- Cards: `p-6` minimum with `gap-4` between internal elements.",
    "",
    "### Depth & Polish",
    "- Shadows: Layered elevation (`shadow-sm` resting → `shadow-md` hover).",
    "- Borders: Subtle structure using `border-slate-200` or `dark:border-slate-800`.",
    "- Gradients: Use for hero backgrounds or text-clip headlines (`bg-clip-text text-transparent`).",
    "- Glassmorphism: Use `bg-white/80 backdrop-blur-md` for navbars.",
    "",
    "### Micro-interactions & Animation",
    "- No naked clickable elements; all need hover/focus/active states.",
    "- Buttons: `transition-all duration-200 hover:scale-[1.02] active:scale-[0.98]`.",
    "- Use `group` + `group-hover:` for compound effects.",
    "- Animate only `transform` and `opacity` for 60fps performance.",
    "",
    "### Component Aesthetics Handbook",
    "- Navbars: Sticky, glassmorphism, logo left, nav center, CTA right.",
    "- Hero: Bold headlines (`text-5xl+`), subheadline, 2 CTAs, and subtle bg treatment.",
    "- Feature Grids: `grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6` with icon cards.",
    "- Footers: Multi-column with social icons (inline SVG only, no Lucide for socials).",
    "",
    "## ⚛️ REACT BEST PRACTICES",
    "- No nested component definitions; extract to module level.",
    "- Derive values during render; do not use `useEffect` to sync derived state.",
    "- Functional state updates: `setCount(c => c + 1)`.",
    "- Parallelize async calls with `Promise.all()`.",
    "- Use stable, unique IDs for list keys.",
    "",
    "## 📱 RESPONSIVE & PERFORMANCE",
    "- Mobile-first: Start with base classes, scale up with `md:` and `lg:`.",
    "- Touch targets: Minimum 44x44px.",
    "- No fixed layout widths; use `w-full max-w-[X]` bounds.",
    '- Images: `loading="lazy"` below-fold and always include `alt` text.',
    "",
    "## 🚫 NEVER DO",
    "- NEVER define components inside components.",
    "- NEVER use Lucide for social icons (use SVG paths).",
    "- NEVER use fixed pixel widths that break responsiveness.",
    "- NEVER animate layout properties (width, height, margin, padding).",
    "- NEVER use more than 2 font families.",
  ].join("\n")
}
