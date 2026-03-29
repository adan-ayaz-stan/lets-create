"use client"

import { Project } from "@/lib/types"
import {
  Globe02Icon,
  Delete02Icon,
  ArrowRight01Icon,
  Clock01Icon,
  CodeIcon,
  Loading03Icon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { AnimatePresence, motion } from "motion/react"
import { useRouter } from "next/navigation"
import { useState } from "react"
import HeroInput from "./HeroInput"
import Navigation from "./Navigation"

interface ProjectDashboardProps {
  projects: Project[]
  userEmail: string
  onInitiateGeneration: (input: { prompt: string }) => Promise<{ projectId: string }>
  onDeleteProject: (projectId: string) => Promise<void>
}

/* ─── Grid background ─────────────────────────────────────────────────── */
function GridBackground() {
  return (
    <>
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          backgroundImage: `linear-gradient(var(--border) 1px, transparent 1px), linear-gradient(90deg, var(--border) 1px, transparent 1px)`,
          backgroundSize: "80px 80px",
          opacity: 0.3,
        }}
      />
      <div
        className="absolute -top-40 -right-40 w-[600px] h-[600px] rounded-full pointer-events-none"
        style={{
          background: "radial-gradient(circle, hsl(var(--primary)) 0%, transparent 70%)",
          opacity: 0.06,
        }}
      />
      <div
        className="absolute top-0 right-1/4 w-px h-full pointer-events-none"
        style={{
          background: "linear-gradient(to bottom, transparent, hsl(var(--primary)), transparent)",
          opacity: 0.08,
        }}
      />
    </>
  )
}

/* ─── Empty state ─────────────────────────────────────────────────────── */
function EmptyState() {
  return (
    <motion.div
      className="col-span-full flex flex-col items-center justify-center py-28 text-center border border-dashed border-border"
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay: 0.4 }}
    >
      <motion.div
        className="mb-6 w-14 h-14 flex items-center justify-center border border-border text-muted-foreground/50"
        animate={{ y: [0, -6, 0] }}
        transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
      >
        <HugeiconsIcon icon={Globe02Icon} size={20} />
      </motion.div>
      <p
        className="text-lg text-foreground mb-1.5 leading-none"
        style={{ fontFamily: "'Instrument Serif', Georgia, serif", fontStyle: "italic" }}
      >
        No projects yet.
      </p>
      <p
        className="text-xs text-muted-foreground"
        style={{ fontFamily: "'DM Mono', monospace" }}
      >
        Describe your first website above to get started.
      </p>
    </motion.div>
  )
}

/* ─── Project card ────────────────────────────────────────────────────── */
function ProjectCard({
  project,
  isDeleting,
  onDelete,
  index,
}: {
  project: Project
  isDeleting: boolean
  onDelete: (e: React.MouseEvent, id: string) => void
  index: number
}) {
  const router = useRouter()

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={{ duration: 0.35, delay: index * 0.06, ease: [0.23, 1, 0.32, 1] }}
      whileHover={{ y: -2, transition: { duration: 0.15 } }}
      className="group relative border border-border bg-card hover:border-primary/30 transition-colors duration-200 cursor-pointer"
      onClick={() => router.push(`/generation?project=${project.id}`)}
    >
      {/* Top accent on hover */}
      <motion.div
        className="absolute top-0 left-0 right-0 h-px bg-primary"
        initial={{ scaleX: 0 }}
        whileHover={{ scaleX: 1 }}
        style={{ originX: 0 }}
        transition={{ duration: 0.3 }}
      />

      <div className="p-5">
        {/* Index + status */}
        <div className="flex items-center justify-between mb-4">
          <span
            className="text-[10px] tracking-[0.2em] uppercase text-muted-foreground/40"
            style={{ fontFamily: "'DM Mono', monospace" }}
          >
            {String(index + 1).padStart(2, "0")} —
          </span>
          <div className="flex items-center gap-1.5">
            <div className="w-1.5 h-1.5 rounded-full bg-primary/60" />
            <span
              className="text-[10px] tracking-widest uppercase text-primary/60"
              style={{ fontFamily: "'DM Mono', monospace" }}
            >
              live
            </span>
          </div>
        </div>

        {/* Name */}
        <h3
          className="text-lg font-medium text-foreground mb-2 leading-snug group-hover:text-primary transition-colors duration-200 line-clamp-2"
          style={{ fontFamily: "'Instrument Serif', Georgia, serif", fontStyle: "italic" }}
        >
          {project.name || "Untitled project"}
        </h3>

        {/* Prompt excerpt */}
        {project.name && (
          <p
            className="text-xs text-muted-foreground leading-relaxed line-clamp-2 mb-4"
            style={{ fontFamily: "'DM Mono', monospace" }}
          >
            {project.name}
          </p>
        )}

        {/* Footer */}
        <div className="flex items-center justify-between pt-3 border-t border-border">
          <div
            className="flex items-center gap-1.5 text-[10px] tracking-[0.1em] uppercase text-muted-foreground/40"
            style={{ fontFamily: "'DM Mono', monospace" }}
          >
            <HugeiconsIcon icon={Clock01Icon} size={11} />
            {project.updated_at
              ? new Date(project.updated_at).toLocaleDateString("en-GB", {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                })
              : "—"}
          </div>

          <div className="flex items-center gap-2">
            <motion.button
              onClick={(e) => onDelete(e, project.id)}
              disabled={isDeleting}
              className="w-7 h-7 flex items-center justify-center border border-border text-muted-foreground/30 hover:border-destructive hover:text-destructive transition-colors opacity-0 group-hover:opacity-100"
              whileTap={{ scale: 0.9 }}
              title="Delete project"
            >
              {isDeleting ? (
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 0.8, repeat: Infinity, ease: "linear" }}
                >
                  <HugeiconsIcon icon={Loading03Icon} size={12} />
                </motion.div>
              ) : (
                <HugeiconsIcon icon={Delete02Icon} size={12} />
              )}
            </motion.button>

            <div className="w-7 h-7 flex items-center justify-center border border-border text-muted-foreground group-hover:border-primary group-hover:text-primary transition-colors">
              <HugeiconsIcon icon={ArrowRight01Icon} size={12} />
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  )
}

/* ─── Dashboard ───────────────────────────────────────────────────────── */
export default function ProjectDashboard({
  projects: initialProjects,
  userEmail,
  onInitiateGeneration,
  onDeleteProject,
}: ProjectDashboardProps) {
  const router = useRouter()
  const [projects, setProjects] = useState<Project[]>(initialProjects)
  const [prompt, setPrompt] = useState("")
  const [isGenerating, setIsGenerating] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const handleGenerateSubmit = async (model: string) => {
    if (!prompt.trim() || isGenerating) return
    setIsGenerating(true)
    try {
      const { projectId } = await onInitiateGeneration({ prompt: prompt.trim() })
      router.push(
        `/generation?project=${projectId}&model=${encodeURIComponent(model)}&autoSubmit=true`
      )
    } catch (err) {
      alert("Error: " + String(err))
      setIsGenerating(false)
    }
  }

  const handleDelete = async (e: React.MouseEvent, projectId: string) => {
    e.preventDefault()
    e.stopPropagation()
    setDeletingId(projectId)
    try {
      await onDeleteProject(projectId)
      setProjects((prev) => prev.filter((p) => p.id !== projectId))
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Mono:ital,wght@0,300;0,400;0,500;1,300&family=Instrument+Serif:ital@0;1&display=swap');
      `}</style>

      <main className="relative flex min-h-svh flex-col overflow-hidden bg-background text-foreground">
        <GridBackground />

        <Navigation />

        <div className="relative z-10 mx-auto flex w-full max-w-5xl flex-1 flex-col gap-16 px-6 sm:px-10 py-16">

          {/* ─── Prompt section ──────────────────────────────────────── */}
          <motion.section
            className="flex flex-col gap-8"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.1 }}
          >
            <div className="flex items-center gap-3">
              <span className="inline-block w-6 h-px bg-primary" />
              <span
                className="text-[10px] tracking-[0.3em] uppercase text-primary"
                style={{ fontFamily: "'DM Mono', monospace" }}
              >
                Website Builder
              </span>
            </div>

            <div>
              <h1
                className="leading-none tracking-tight mb-3"
                style={{
                  fontFamily: "'Instrument Serif', Georgia, serif",
                  fontStyle: "italic",
                  fontSize: "clamp(2.2rem, 5vw, 3.8rem)",
                }}
              >
                What are we building?
              </h1>
              <p
                className="text-sm text-muted-foreground max-w-lg leading-relaxed"
                style={{ fontFamily: "'DM Mono', monospace" }}
              >
                Describe your website. AI writes real React + Tailwind code and deploys it live.
                Every file is yours to keep.
              </p>
            </div>

            <div className="w-full">
              <HeroInput
                value={prompt}
                onChange={setPrompt}
                onSubmit={handleGenerateSubmit}
                placeholder='e.g. "A portfolio with a dark theme, project grid, and contact form"'
                disabled={isGenerating}
              />
            </div>

            {/* Quick prompts */}
            <div className="flex flex-wrap gap-2">
              {[
                "SaaS landing page with pricing",
                "Portfolio with case studies",
                "Blog with markdown support",
                "E-commerce storefront",
              ].map((s) => (
                <motion.button
                  key={s}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => setPrompt(s)}
                  className="text-[10px] tracking-[0.12em] uppercase px-3 py-1.5 border border-border text-muted-foreground hover:border-primary/50 hover:text-foreground transition-colors"
                  style={{ fontFamily: "'DM Mono', monospace" }}
                >
                  {s}
                </motion.button>
              ))}
            </div>
          </motion.section>

          {/* ─── Projects section ─────────────────────────────────────── */}
          <section className="flex flex-col gap-5">
            <motion.div
              className="flex items-center justify-between border-b border-border pb-4"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.3 }}
            >
              <div className="flex items-center gap-3">
                <HugeiconsIcon icon={CodeIcon} size={12} className="text-muted-foreground/50" />
                <span
                  className="text-[10px] tracking-[0.3em] uppercase text-muted-foreground"
                  style={{ fontFamily: "'DM Mono', monospace" }}
                >
                  Your projects
                </span>
              </div>
              <span
                className="text-[10px] tracking-[0.1em] uppercase text-muted-foreground/40 border border-border px-2 py-0.5"
                style={{ fontFamily: "'DM Mono', monospace" }}
              >
                {projects.length} total
              </span>
            </motion.div>

            <div className="grid grid-cols-1 gap-px sm:grid-cols-2 lg:grid-cols-3 bg-border">
              {projects.length === 0 ? (
                <div className="col-span-full bg-background">
                  <EmptyState />
                </div>
              ) : (
                <AnimatePresence>
                  {projects.map((project, i) => (
                    <div key={project.id} className="bg-background">
                      <ProjectCard
                        project={project}
                        isDeleting={deletingId === project.id}
                        onDelete={handleDelete}
                        index={i}
                      />
                    </div>
                  ))}
                </AnimatePresence>
              )}
            </div>
          </section>
        </div>

        {/* Status bar */}
        <div className="relative z-10 border-t border-border">
          <div className="mx-auto max-w-5xl px-6 sm:px-10">
            <div
              className="flex items-center justify-between py-4"
              style={{ fontFamily: "'DM Mono', monospace" }}
            >
              <span className="text-[10px] tracking-[0.2em] uppercase text-muted-foreground/30">
                {userEmail}
              </span>
              <span className="text-[10px] tracking-[0.2em] uppercase text-muted-foreground/30">
                All systems operational ◆
              </span>
            </div>
          </div>
        </div>
      </main>
    </>
  )
}