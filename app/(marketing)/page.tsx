"use client"

import { ArrowUpRight01Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { motion, useInView, useScroll, useTransform } from "framer-motion"
import { createClient } from "@/lib/client"
import { ArrowRight, Check } from "lucide-react"
import Link from "next/link"
import { Suspense, useEffect, useRef, useState } from "react"

function useSession() {
  const [isLoggedIn, setIsLoggedIn] = useState<boolean | null>(null)
  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getUser().then(({ data: { user } }) => {
      setIsLoggedIn(!!user)
    })
  }, [])
  return isLoggedIn
}

function CTAButton({ label, large }: { label: string; large?: boolean }) {
  const isLoggedIn = useSession()
  const href = isLoggedIn ? "/projects" : "/auth/login"
  const px = large ? "px-10 py-4" : "px-7 py-3.5"

  return (
    <Link href={href}>
      <motion.button
        whileHover={{ scale: large ? 1.03 : 1.02 }}
        whileTap={{ scale: large ? 0.97 : 0.98 }}
        className={`group flex items-center gap-3 ${px} text-sm tracking-wide bg-primary text-primary-foreground hover:opacity-90 transition-opacity`}
        style={{ fontFamily: "'DM Mono', monospace" }}
      >
        {label}
        <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
      </motion.button>
    </Link>
  )
}

/* ─── Ticker ─────────────────────────────────────────────────────────── */
function Ticker() {
  const items = [
    "Describe it", "AI writes the code", "Preview live",
    "Deploy in seconds", "Full-stack output", "No IDE needed",
    "React · Next.js · Tailwind", "Claude-powered", "Ship today",
  ]
  const doubled = [...items, ...items]

  return (
    <div className="relative overflow-hidden border-y border-border py-3 bg-card">
      <motion.div
        className="flex gap-10 whitespace-nowrap"
        animate={{ x: ["0%", "-50%"] }}
        transition={{ duration: 28, repeat: Infinity, ease: "linear" }}
      >
        {doubled.map((item, i) => (
          <span
            key={i}
            className="flex items-center gap-10 text-xs tracking-[0.25em] uppercase text-muted-foreground"
            style={{ fontFamily: "'DM Mono', monospace" }}
          >
            {item}
            <span className="text-primary">◆</span>
          </span>
        ))}
      </motion.div>
    </div>
  )
}

/* ─── Terminal Block ─────────────────────────────────────────────────── */
function TerminalBlock() {
  const lines = [
    { prompt: "$", cmd: "create --describe", delay: 0.6 },
    { prompt: ">", cmd: '"A SaaS dashboard with auth & billing"', delay: 1.0, muted: true },
    { prompt: ">", cmd: "Scaffolding project structure...", delay: 1.8, muted: true },
    { prompt: ">", cmd: "Writing components: 34 files", delay: 2.2, muted: true },
    { prompt: ">", cmd: "Tailwind + shadcn/ui applied ✓", delay: 2.6, accent: true },
    { prompt: "$", cmd: "preview --live", delay: 3.2 },
    { prompt: ">", cmd: "Hot reload active on :3000", delay: 3.6, muted: true },
    { prompt: "$", cmd: "deploy --production", delay: 4.2 },
    { prompt: ">", cmd: "Live → dashboard.vercel.app ✓", delay: 4.8, accent: true },
  ]

  return (
    <motion.div
      className="relative text-sm overflow-hidden border border-border bg-card"
      style={{ fontFamily: "'DM Mono', monospace" }}
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.4, duration: 0.6 }}
    >
      {/* Header bar */}
      <div className="flex items-center gap-2 px-4 py-3 border-b border-border bg-muted/40">
        <div className="w-2.5 h-2.5 rounded-full bg-muted" />
        <div className="w-2.5 h-2.5 rounded-full bg-muted" />
        <div className="w-2.5 h-2.5 rounded-full bg-primary/60" />
        <span className="ml-3 text-[10px] tracking-widest text-muted-foreground uppercase">builder.sh</span>
      </div>

      {/* Scanlines */}
      <div className="absolute inset-0 pointer-events-none bg-[repeating-linear-gradient(0deg,transparent,transparent_2px,rgba(0,0,0,0.06)_2px,rgba(0,0,0,0.06)_4px)]" />

      <div className="p-5 space-y-2 relative z-10">
        {lines.map((line, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: line.delay }}
            className="flex gap-3 leading-relaxed"
          >
            <span className={line.accent ? "text-primary" : "text-muted-foreground/40"}>
              {line.prompt}
            </span>
            <span className={
              line.accent ? "text-primary"
              : line.muted ? "text-muted-foreground"
              : "text-foreground"
            }>
              {line.cmd}
            </span>
          </motion.div>
        ))}

        <motion.div
          className="flex gap-3"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 5.2 }}
        >
          <span className="text-muted-foreground/40">$</span>
          <motion.span
            className="inline-block w-2 h-4 bg-primary"
            animate={{ opacity: [1, 0] }}
            transition={{ duration: 0.7, repeat: Infinity }}
          />
        </motion.div>
      </div>
    </motion.div>
  )
}

/* ─── Feature Row ────────────────────────────────────────────────────── */
function FeatureRow({
  num, title, desc, tag, delay = 0
}: {
  num: string; title: string; desc: string; tag: string; delay?: number
}) {
  const ref = useRef(null)
  const inView = useInView(ref, { once: true, margin: "-60px" })

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 30 }}
      animate={inView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.5, delay }}
    >
      <motion.div
        whileHover="hover"
        className="group relative grid grid-cols-[80px_1fr_auto] md:grid-cols-[120px_1fr_180px_auto] items-start gap-6 md:gap-10 py-8 border-b border-border"
      >
        <motion.div
          className="absolute inset-0 bg-primary/5 -mx-6 pointer-events-none"
          initial={{ scaleX: 0 }}
          variants={{ hover: { scaleX: 1 } }}
          transition={{ duration: 0.3 }}
          style={{ originX: 0 }}
        />

        <div
          className="pt-1 text-xs tracking-[0.2em] text-muted-foreground uppercase relative z-10"
          style={{ fontFamily: "'DM Mono', monospace" }}
        >
          {num}
        </div>

        <div className="relative z-10">
          <h3
            className="text-2xl md:text-3xl font-bold text-foreground mb-2 tracking-tight leading-none group-hover:text-primary transition-colors duration-200"
            style={{ fontFamily: "'Instrument Serif', Georgia, serif", fontStyle: "italic" }}
          >
            {title}
          </h3>
          <p
            className="text-sm text-muted-foreground max-w-md leading-relaxed"
            style={{ fontFamily: "'DM Mono', monospace" }}
          >
            {desc}
          </p>
        </div>

        <div className="hidden md:flex items-center relative z-10 pt-1">
          <span
            className="text-xs tracking-[0.15em] text-muted-foreground uppercase border border-border px-3 py-1"
            style={{ fontFamily: "'DM Mono', monospace" }}
          >
            {tag}
          </span>
        </div>

        <div className="relative z-10 pt-1">
          <div className="w-9 h-9 flex items-center justify-center border border-border text-muted-foreground group-hover:border-primary group-hover:text-primary transition-colors">
            <HugeiconsIcon icon={ArrowUpRight01Icon} size={16} color="currentColor" strokeWidth={1.5} />
          </div>
        </div>
      </motion.div>
    </motion.div>
  )
}

/* ─── Process Step ───────────────────────────────────────────────────── */
function ProcessStep({
  num, title, desc, code, delay = 0
}: {
  num: string; title: string; desc: string; code: string; delay?: number
}) {
  const ref = useRef(null)
  const inView = useInView(ref, { once: true, margin: "-60px" })

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, x: -20 }}
      animate={inView ? { opacity: 1, x: 0 } : {}}
      transition={{ duration: 0.5, delay }}
      className="flex gap-6 md:gap-10"
    >
      <div className="flex flex-col items-center flex-shrink-0">
        <div
          className="w-10 h-10 flex items-center justify-center border border-primary/40 text-primary text-sm"
          style={{ fontFamily: "'DM Mono', monospace" }}
        >
          {num}
        </div>
        <div className="flex-1 w-px bg-border mt-3" />
      </div>

      <div className="pb-12">
        <h3
          className="text-xl font-bold text-foreground mb-1 tracking-tight"
          style={{ fontFamily: "'Instrument Serif', Georgia, serif", fontStyle: "italic" }}
        >
          {title}
        </h3>
        <p
          className="text-sm text-muted-foreground mb-4 max-w-sm leading-relaxed"
          style={{ fontFamily: "'DM Mono', monospace" }}
        >
          {desc}
        </p>
        <div
          className="text-xs text-primary/70 bg-primary/5 border border-primary/10 px-4 py-2 inline-block"
          style={{ fontFamily: "'DM Mono', monospace" }}
        >
          {code}
        </div>
      </div>
    </motion.div>
  )
}

/* ─── Stat Block ─────────────────────────────────────────────────────── */
function StatBlock({ val, label, delay = 0 }: { val: string; label: string; delay?: number }) {
  const ref = useRef(null)
  const inView = useInView(ref, { once: true })
  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 20 }}
      animate={inView ? { opacity: 1, y: 0 } : {}}
      transition={{ delay }}
    >
      <motion.div
        initial={{ scale: 0.8 }}
        animate={inView ? { scale: 1 } : {}}
        transition={{ type: "spring", stiffness: 120, delay: delay + 0.1 }}
        className="font-bold leading-none mb-2 text-primary"
        style={{
          fontFamily: "'DM Mono', monospace",
          fontSize: "clamp(2rem, 4vw, 3.5rem)",
        }}
      >
        {val}
      </motion.div>
      <p
        className="text-[11px] tracking-[0.15em] uppercase text-muted-foreground"
        style={{ fontFamily: "'DM Mono', monospace" }}
      >
        {label}
      </p>
    </motion.div>
  )
}

/* ─── Main Page ──────────────────────────────────────────────────────── */
function HomePageContent() {
  const [mounted, setMounted] = useState(false)
  const { scrollYProgress } = useScroll()
  const heroY = useTransform(scrollYProgress, [0, 0.4], [0, -60])

  useEffect(() => { setMounted(true) }, [])

  return (
    <div className="overflow-x-hidden bg-background text-foreground">
      <style>{`
        
      `}</style>

      {/* ═══ HERO ═══════════════════════════════════════════════════════ */}
      <section className="relative min-h-[calc(100vh-3.5rem)] flex flex-col justify-center overflow-hidden">

        {/* Architectural grid */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage: `linear-gradient(var(--border) 1px, transparent 1px), linear-gradient(90deg, var(--border) 1px, transparent 1px)`,
            backgroundSize: "80px 80px",
            opacity: 0.4,
          }}
        />

        {/* Ambient glow */}
        <div
          className="absolute -top-40 -right-40 w-[700px] h-[700px] rounded-full pointer-events-none"
          style={{
            background: "radial-gradient(circle, hsl(var(--primary)) 0%, transparent 70%)",
            opacity: 0.07,
          }}
        />

        {/* Vertical accent line */}
        <div
          className="absolute top-0 left-1/3 w-px h-full pointer-events-none"
          style={{
            background: "linear-gradient(to bottom, transparent, hsl(var(--primary)), transparent)",
            opacity: 0.12,
          }}
        />

        <div className="container mx-auto px-6 sm:px-10 py-20 relative z-10">
          <div className="grid lg:grid-cols-[1fr_420px] gap-12 lg:gap-20 items-center">

            {/* Left */}
            <motion.div style={{ y: heroY }}>
              <motion.div
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.5 }}
                className="flex items-center gap-3 mb-8"
              >
                <span className="inline-block w-8 h-px bg-primary" />
                <span
                  className="text-[10px] tracking-[0.3em] uppercase text-primary"
                  style={{ fontFamily: "'DM Mono', monospace" }}
                >
                  AI Website Builder — 2025
                </span>
              </motion.div>

              <motion.h1
                initial={{ opacity: 0, y: 60 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, delay: 0.1 }}
                className="leading-[0.92] tracking-tight mb-8"
                style={{ fontSize: "clamp(3rem, 8vw, 7rem)" }}
              >
                <span className="display-serif block text-foreground">Describe it.</span>
                <span
                  className="block font-bold text-primary"
                  style={{ fontFamily: "'DM Mono', monospace", letterSpacing: "-0.03em" }}
                >
                  AI builds it.
                </span>
                <span className="display-serif block text-muted-foreground">You own</span>
                <span className="display-serif block text-foreground">every line.</span>
              </motion.h1>

              <motion.p
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5 }}
                className="text-sm text-muted-foreground max-w-md leading-relaxed mb-10"
                style={{ fontFamily: "'DM Mono', monospace" }}
              >
                Tell us what you want to build. The AI writes real, production-quality
                frontend and backend code — React, Next.js, Tailwind — and deploys
                it live. No templates. No drag-and-drop. Actual code you can keep.
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.65 }}
                className="flex flex-col sm:flex-row items-start sm:items-center gap-4"
              >
                <CTAButton label="Start Building" />

                <Link href="/payment">
                  <button
                    className="text-sm text-muted-foreground hover:text-foreground transition-colors underline underline-offset-4 decoration-border hover:decoration-muted-foreground"
                    style={{ fontFamily: "'DM Mono', monospace" }}
                  >
                    View pricing →
                  </button>
                </Link>
              </motion.div>

              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.9 }}
                className="mt-8 flex flex-wrap items-center gap-6"
              >
                {["Free tier", "No CC required", "Export your code"].map((t, i) => (
                  <span
                    key={i}
                    className="flex items-center gap-2 text-[10px] tracking-[0.2em] uppercase text-muted-foreground/60"
                    style={{ fontFamily: "'DM Mono', monospace" }}
                  >
                    <Check className="h-3 w-3 text-primary" />
                    {t}
                  </span>
                ))}
              </motion.div>
            </motion.div>

            {/* Right: terminal */}
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3, duration: 0.7 }}
              className="hidden lg:block"
            >
              <div className="flex items-center gap-3 mb-4">
                <div className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
                <span
                  className="text-[10px] tracking-[0.2em] uppercase text-muted-foreground"
                  style={{ fontFamily: "'DM Mono', monospace" }}
                >
                  Live generation session
                </span>
              </div>

              <TerminalBlock />

              {/* Stat strip */}
              <div className="mt-4 grid grid-cols-3 border border-border">
                {[
                  { val: "34",    label: "files written" },
                  { val: "4.1s",  label: "to first preview" },
                  { val: "100%",  label: "yours to keep" },
                ].map((s, i) => (
                  <div key={i} className={`px-4 py-3 ${i < 2 ? "border-r border-border" : ""}`}>
                    <div
                      className="text-base font-bold text-primary"
                      style={{ fontFamily: "'DM Mono', monospace" }}
                    >
                      {s.val}
                    </div>
                    <div
                      className="text-[10px] tracking-widest uppercase text-muted-foreground mt-0.5"
                      style={{ fontFamily: "'DM Mono', monospace" }}
                    >
                      {s.label}
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          </div>
        </div>

        <div className="absolute bottom-0 left-0 right-0 h-px bg-border" />
      </section>

      {/* ═══ TICKER ═════════════════════════════════════════════════════ */}
      <Ticker />

      {/* ═══ HOW IT WORKS ═══════════════════════════════════════════════ */}
      <section className="py-20 md:py-28 container mx-auto px-6 sm:px-10">
        <div
          className="flex items-end justify-between mb-2 border-b border-border pb-4"
          style={{ fontFamily: "'DM Mono', monospace" }}
        >
          <span className="text-[10px] tracking-[0.3em] uppercase text-muted-foreground">02 / Capabilities</span>
          <span className="text-[10px] tracking-[0.3em] uppercase text-primary">One tool. Real output.</span>
        </div>

        <div className="mb-10 pt-4">
          <h2
            className="display-serif leading-none text-foreground"
            style={{ fontSize: "clamp(2.5rem, 5vw, 4.5rem)" }}
          >
            Everything a website needs.<br />
            <span className="text-primary">Nothing you don't.</span>
          </h2>
        </div>

        <FeatureRow
          num="01 —" title="Describe your vision"
          desc="Write a sentence, a paragraph, or paste your notes. The AI reads intent — it'll ask smart clarifying questions before touching a single line of code."
          tag="Natural language" delay={0}
        />
        <FeatureRow
          num="02 —" title="Watch it get built"
          desc="Real React components. Real Tailwind styles. Real API routes. Not a template — production-quality code written specifically for what you described."
          tag="Full-stack output" delay={0.1}
        />
        <FeatureRow
          num="03 —" title="Iterate in seconds"
          desc="'Make the hero bigger.' 'Add a dark mode.' 'Change the pricing.' Each instruction rewrites exactly what needs changing — nothing else."
          tag="Chat-driven edits" delay={0.15}
        />
        <FeatureRow
          num="04 —" title="Deploy or export"
          desc="Push live to Vercel in one click. Or download the complete codebase and take it anywhere. You own every file, forever."
          tag="Code · Deploy" delay={0.2}
        />
      </section>

      {/* ═══ METRICS ════════════════════════════════════════════════════ */}
      <section className="relative overflow-hidden border-y border-border bg-card">
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage: "linear-gradient(var(--border) 1px, transparent 1px)",
            backgroundSize: "1px 40px",
            opacity: 0.5,
          }}
        />
        <div className="container mx-auto px-6 sm:px-10 py-16 md:py-20 relative z-10">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-0">
            {[
              { val: "10×",   label: "Faster than hand-coding" },
              { val: "<5s",   label: "To first live preview" },
              { val: "100%",  label: "Real, exportable code" },
              { val: "∞",     label: "Iterations per project" },
            ].map((s, i) => (
              <div key={i} className={`px-6 md:px-10 py-8 ${i > 0 ? "border-l border-border" : ""}`}>
                <StatBlock val={s.val} label={s.label} delay={i * 0.1} />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══ PROCESS ════════════════════════════════════════════════════ */}
      <section className="py-20 md:py-28 container mx-auto px-6 sm:px-10">
        <div
          className="flex items-end justify-between mb-2 border-b border-border pb-4"
          style={{ fontFamily: "'DM Mono', monospace" }}
        >
          <span className="text-[10px] tracking-[0.3em] uppercase text-muted-foreground">03 / Process</span>
          <span className="text-[10px] tracking-[0.3em] uppercase text-primary">Three steps. One live website.</span>
        </div>

        <div className="grid md:grid-cols-2 gap-12 lg:gap-20 mt-10">
          <div>
            <h2
              className="display-serif leading-none mb-6 text-foreground"
              style={{ fontSize: "clamp(2.5rem, 4vw, 4rem)" }}
            >
              From blank page<br />
              to <span className="text-primary">live URL.</span><br />
              <span className="text-muted-foreground">No detours.</span>
            </h2>
            <p
              className="text-sm text-muted-foreground max-w-sm leading-relaxed"
              style={{ fontFamily: "'DM Mono', monospace" }}
            >
              We removed every friction point between your idea and a
              working website. Three steps, deliberately linear — because
              complexity is the enemy of shipping.
            </p>
          </div>

          <div>
            <ProcessStep
              num="01" title="Describe"
              desc="Tell the AI what you want to build. Be as vague or detailed as you like — it reads between the lines and asks clarifying questions when it matters."
              code='$ create "my SaaS landing page with pricing"' delay={0}
            />
            <ProcessStep
              num="02" title="Preview"
              desc="Watch your website appear in real time. Tweak it with plain English — layout, copy, colors, components — as many times as you need."
              code="$ preview → localhost:3000 (hot reload active)" delay={0.15}
            />
            <ProcessStep
              num="03" title="Ship"
              desc="One click to deploy. Custom domain, SSL, CDN — already handled. Or export the code and host it yourself. Either way, it's yours."
              code="$ deploy → mysite.vercel.app (live in 4s)" delay={0.3}
            />
          </div>
        </div>
      </section>

      {/* ═══ CTA ════════════════════════════════════════════════════════ */}
      <section className="relative overflow-hidden border-t border-border">
        <div
          className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[400px] pointer-events-none"
          style={{
            background: "radial-gradient(ellipse at center top, hsl(var(--primary)) 0%, transparent 65%)",
            opacity: 0.07,
          }}
        />

        <div className="container mx-auto px-6 sm:px-10 py-24 md:py-36 relative z-10">
          <div className="max-w-3xl mx-auto text-center">

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="mb-8 flex justify-center"
            >
              <span
                className="text-[10px] tracking-[0.3em] uppercase text-primary"
                style={{ fontFamily: "'DM Mono', monospace" }}
              >
                ◆ &nbsp; Your website is one prompt away
              </span>
            </motion.div>

            <motion.h2
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 }}
              className="display-serif leading-none mb-6 text-foreground"
              style={{ fontSize: "clamp(3rem, 7vw, 6rem)" }}
            >
              Stop planning.<br />
              <span className="text-primary">Start shipping.</span>
            </motion.h2>

            <motion.p
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.2 }}
              className="text-sm text-muted-foreground max-w-md mx-auto mb-10 leading-relaxed"
              style={{ fontFamily: "'DM Mono', monospace" }}
            >
              Your idea deserves a real website, not a Notion doc. It takes
              about thirty seconds to get started — and your first project is free.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.3 }}
              className="flex flex-col sm:flex-row items-center justify-center gap-4"
            >
              <CTAButton label="Open the Builder" large />

              <Link href="/payment">
                <button
                  className="text-sm text-muted-foreground hover:text-foreground transition-colors"
                  style={{ fontFamily: "'DM Mono', monospace" }}
                >
                  See pricing plans →
                </button>
              </Link>
            </motion.div>

            <motion.p
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              viewport={{ once: true }}
              transition={{ delay: 0.5 }}
              className="mt-8 text-[11px] tracking-[0.15em] uppercase text-muted-foreground/40"
              style={{ fontFamily: "'DM Mono', monospace" }}
            >
              Free tier available &nbsp;·&nbsp; No credit card &nbsp;·&nbsp; Export your code anytime
            </motion.p>
          </div>
        </div>

        {/* Bottom status bar */}
        <div className="absolute bottom-0 left-0 right-0 border-t border-border">
          <div className="container mx-auto px-6 sm:px-10">
            <div
              className="flex items-center justify-between py-4"
              style={{ fontFamily: "'DM Mono', monospace" }}
            >
              <span className="text-[10px] tracking-[0.2em] uppercase text-muted-foreground/40">Let's Create v2.0</span>
              <span className="text-[10px] tracking-[0.2em] uppercase text-muted-foreground/40">Status: All systems operational ◆</span>
            </div>
          </div>
        </div>
      </section>

    </div>
  )
}

export default function HomePage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-background">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex flex-col items-center gap-4"
        >
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 1.2, repeat: Infinity, ease: "linear" }}
            className="w-8 h-8 border border-primary border-t-transparent rounded-full"
          />
          <span
            className="text-xs tracking-[0.3em] uppercase text-muted-foreground"
            style={{ fontFamily: "'DM Mono', monospace" }}
          >
            Initialising
          </span>
        </motion.div>
      </div>
    }>
      <HomePageContent />
    </Suspense>
  )
}