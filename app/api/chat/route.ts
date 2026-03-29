import { appConfig } from "@/config/app.config"
import {
  addMessage,
  getProject,
  getUserDailyMessageCount,
} from "@/lib/db/queries"
import { createGoogleGenerativeAI } from "@ai-sdk/google"
import { createOpenAI } from "@ai-sdk/openai"
import { createClient } from "@/lib/server"
import { createOpenRouter } from "@openrouter/ai-sdk-provider" // <-- Import this
import { convertToModelMessages, streamText, tool } from "ai"
import { z } from "zod"

// Use the official provider instead of createOpenAI
const openrouter = createOpenRouter({
  apiKey: process.env.OPENROUTER_API_KEY,
})

const moonshot = createOpenAI({
  baseURL: "https://api.moonshot.cn/v1",
  apiKey: process.env.MOONSHOT_API_KEY,
})

const google = createGoogleGenerativeAI({
  apiKey: process.env.GEMINI_API_KEY,
})

function getModel(modelString: string) {
  const target = modelString || appConfig.ai.defaultModel

  if (target.startsWith("google/")) return google(target.replace("google/", ""))
  if (target.startsWith("openrouter/"))
    return openrouter(target.replace("openrouter/", ""))
  if (target.startsWith("moonshotai/"))
    return moonshot.chat(target.replace("moonshotai/", ""))

  return openrouter(appConfig.ai.defaultModel.replace("openrouter/", ""))
}

export async function POST(req: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return new Response("Unauthorized", { status: 401 })
  const userId = user.id

  const body = await req.json()
  const { messages, projectId, sessionId } = body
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

  // 3. Pass the mapped coreMessages to streamText
  const result = streamText({
    model: getModel(model),
    system: `You have access to the user's workspace via tools. Use createFile, patchFile, readFile, searchWorkspace, listDirectory and runCommand to interact with the codebase. ${buildSystemPrompt()}.`,
    messages: coreMessages,
    temperature: appConfig.ai.defaultTemperature,

    tools: {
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
              "The exact terminal command to run, e.g., 'npm install lucide-react'"
            ),
        }),
      }),
    },

    async onFinish({ text, toolCalls, toolResults }) {
      await addMessage(
        projectId,
        sessionId,
        "assistant",
        text,
        toolCalls && toolCalls.length > 0 ? toolCalls : undefined,
        toolResults && toolResults.length > 0 ? toolResults : undefined
      )
    },
  })

  return result.toUIMessageStreamResponse()
}

function buildSystemPrompt(): string {
  return [
    "You are an elite frontend engineer and UI/UX designer specializing in React, Vite, and Tailwind CSS v3. You build stunning, production-grade websites with pixel-perfect design and performant code.",
    "",
    "## 🛠️ TOOL & WORKFLOW RULES",
    "- The app is already running on port 5173. NEVER attempt to start, restart, or change the port of the dev server.",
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
