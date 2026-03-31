// app/(marketing)/changelog/page.tsx
import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Changelog",
  description: "Every release, every fix, every improvement — documented as we ship it.",
}

const RELEASES = [
  {
    version: "v2.1.0",
    date: "March 28, 2026",
    tag: "Latest",
    type: "Feature",
    title: "Supabase Auth & Row-Level Security",
    notes: [
      { type: "feat", text: "Migrated authentication stack to Supabase — email/password, magic links, and OAuth ready" },
      { type: "feat", text: "Added Row-Level Security policies to all user-scoped tables" },
      { type: "feat", text: "Implemented per-user rate limiting — 10 AI messages/user, with tool calls excluded from quota" },
      { type: "fix", text: "Fixed session persistence on page refresh in certain Safari versions" },
      { type: "fix", text: "Resolved redirect loop on auth.confirm callback with invalid tokens" },
    ],
  },
  {
    version: "v2.0.0",
    date: "March 10, 2026",
    tag: "Major",
    type: "Release",
    title: "Generation Engine v2 — SSE Streaming",
    notes: [
      { type: "feat", text: "Rearchitected generation pipeline to use Server-Sent Events — no more polling" },
      { type: "feat", text: "Removed database-backed command queue from the hot path — 60% latency reduction" },
      { type: "feat", text: "File patch application now handles partial failures gracefully — generation continues on non-critical errors" },
      { type: "feat", text: "New terminal-style generation UI with real-time file write progress" },
      { type: "feat", text: "Added autofix capability — AI detects and resolves common build errors automatically" },
      { type: "chore", text: "Upgraded to React 19 and Next.js 15" },
    ],
  },
  {
    version: "v1.8.2",
    date: "February 22, 2026",
    tag: null,
    type: "Patch",
    title: "Generation stability and error recovery",
    notes: [
      { type: "fix", text: "Fixed white-screen regression on autofix completion introduced in v1.8.0" },
      { type: "fix", text: "Resolved edge case where streamed patches could be applied out of order under high load" },
      { type: "perf", text: "Reduced AI response latency by pre-warming connection pool" },
    ],
  },
  {
    version: "v1.8.0",
    date: "February 10, 2026",
    tag: null,
    type: "Feature",
    title: "Project Dashboard & Multi-project support",
    notes: [
      { type: "feat", text: "Added projects dashboard — create, rename, archive and manage multiple projects" },
      { type: "feat", text: "Projects now persist across sessions with Supabase-backed storage" },
      { type: "feat", text: "Added project sharing via read-only link (Pro)" },
      { type: "feat", text: "Model selector — switch between Claude models per project" },
    ],
  },
  {
    version: "v1.5.0",
    date: "January 18, 2026",
    tag: null,
    type: "Feature",
    title: "Code export & deploy integration",
    notes: [
      { type: "feat", text: "One-click full project export as downloadable ZIP" },
      { type: "feat", text: "Vercel deploy integration — push live directly from the builder (Pro)" },
      { type: "feat", text: "Added live preview iframe with hot reload support" },
    ],
  },
  {
    version: "v1.0.0",
    date: "December 1, 2025",
    tag: "Genesis",
    type: "Release",
    title: "Initial public launch",
    notes: [
      { type: "feat", text: "AI-powered code generation from natural language prompts" },
      { type: "feat", text: "Real-time file tree and code editor view" },
      { type: "feat", text: "React + Next.js + Tailwind CSS output by default" },
      { type: "feat", text: "Free tier: 3 projects, 10 messages each" },
    ],
  },
]

const TYPE_COLORS: Record<string, string> = {
  feat: "text-primary",
  fix: "text-destructive",
  perf: "text-muted-foreground",
  chore: "text-muted-foreground/60",
}

const TYPE_LABELS: Record<string, string> = {
  feat: "feat",
  fix: "fix",
  perf: "perf",
  chore: "chore",
}

export default function ChangelogPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">

      {/* ── Hero ────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden border-b border-border py-24 md:py-32">
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage: `linear-gradient(var(--border) 1px, transparent 1px), linear-gradient(90deg, var(--border) 1px, transparent 1px)`,
            backgroundSize: "80px 80px",
            opacity: 0.30,
          }}
        />
        <div className="container mx-auto px-6 sm:px-10 relative z-10">
          <div className="flex items-center gap-3 mb-8">
            <span className="inline-block w-8 h-px bg-primary" />
            <span
              className="text-[10px] tracking-[0.3em] uppercase text-primary"
              style={{ fontFamily: "'DM Mono', monospace" }}
            >
              Changelog — What's Shipped
            </span>
          </div>
          <h1
            className="display-serif leading-none text-foreground mb-4"
            style={{ fontSize: "clamp(3rem, 7vw, 5.5rem)" }}
          >
            Every release.
            <br />
            <span className="text-primary">Documented as we ship it.</span>
          </h1>
          <p
            className="text-sm text-muted-foreground max-w-md mt-6 leading-relaxed"
            style={{ fontFamily: "'DM Mono', monospace" }}
          >
            We ship fast and document everything. You'll always know exactly what changed,
            when, and why.
          </p>
        </div>
      </section>

      {/* ── Releases ────────────────────────────────────────────── */}
      <section className="container mx-auto px-6 sm:px-10 py-16 md:py-24">
        <div className="max-w-3xl">
          {RELEASES.map((release, i) => (
            <div key={release.version} className="flex gap-8 md:gap-16">

              {/* Timeline spine */}
              <div className="flex flex-col items-center flex-shrink-0 pt-1">
                <div
                  className="w-10 h-10 flex items-center justify-center border border-primary/30 text-primary text-[10px]"
                  style={{ fontFamily: "'DM Mono', monospace" }}
                >
                  {String(i + 1).padStart(2, "0")}
                </div>
                {i < RELEASES.length - 1 && (
                  <div className="flex-1 w-px bg-border mt-3 min-h-[60px]" />
                )}
              </div>

              {/* Content */}
              <div className="pb-14">
                {/* Meta */}
                <div
                  className="flex flex-wrap items-center gap-3 mb-4"
                  style={{ fontFamily: "'DM Mono', monospace" }}
                >
                  <span className="text-sm font-bold text-foreground">{release.version}</span>
                  {release.tag && (
                    <span className="text-[9px] tracking-[0.2em] uppercase border border-primary/30 text-primary px-2 py-0.5">
                      {release.tag}
                    </span>
                  )}
                  <span className="text-[10px] tracking-[0.15em] uppercase text-muted-foreground">
                    {release.type}
                  </span>
                  <span className="text-muted-foreground/30">·</span>
                  <span className="text-[10px] tracking-[0.15em] uppercase text-muted-foreground/50">
                    {release.date}
                  </span>
                </div>

                <h2
                  className="text-xl md:text-2xl font-bold text-foreground mb-6 tracking-tight leading-snug"
                  style={{ fontFamily: "'Instrument Serif', Georgia, serif", fontStyle: "italic" }}
                >
                  {release.title}
                </h2>

                <ul className="flex flex-col gap-3">
                  {release.notes.map((note, j) => (
                    <li
                      key={j}
                      className="flex items-start gap-3 text-xs text-muted-foreground"
                      style={{ fontFamily: "'DM Mono', monospace" }}
                    >
                      <span className={`flex-shrink-0 mt-0.5 font-medium ${TYPE_COLORS[note.type] ?? "text-muted-foreground"}`}>
                        {TYPE_LABELS[note.type]}
                      </span>
                      <span className="text-border mx-1">·</span>
                      {note.text}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
