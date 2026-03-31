// components/auth-shell.tsx
"use client"

import { motion } from "motion/react"
import Link from "next/link"

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <>

      <div className="relative min-h-svh flex flex-col bg-background text-foreground overflow-hidden">

        {/* Architectural grid */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage: `linear-gradient(var(--border) 1px, transparent 1px), linear-gradient(90deg, var(--border) 1px, transparent 1px)`,
            backgroundSize: "80px 80px",
            opacity: 0.35,
          }}
        />

        {/* Ambient glow */}
        <div
          className="absolute -top-40 -left-40 w-[600px] h-[600px] rounded-full pointer-events-none"
          style={{
            background: "radial-gradient(circle, hsl(var(--primary)) 0%, transparent 70%)",
            opacity: 0.06,
          }}
        />

        {/* Vertical accent line */}
        <div
          className="absolute top-0 right-1/3 w-px h-full pointer-events-none"
          style={{
            background: "linear-gradient(to bottom, transparent, hsl(var(--primary)), transparent)",
            opacity: 0.1,
          }}
        />

        {/* Top nav strip */}
        <div className="relative z-10 border-b border-border">
          <div className="container mx-auto px-6 sm:px-10">
            <div
              className="flex items-center justify-between py-4"
              style={{ fontFamily: "'DM Mono', monospace" }}
            >
              <Link href="/" className="flex items-center gap-3 group">
                <span className="inline-block w-6 h-px bg-primary group-hover:w-10 transition-all duration-300" />
                <span className="text-[10px] tracking-[0.3em] uppercase text-primary">
                  Let's Create
                </span>
              </Link>
              <span className="text-[10px] tracking-[0.2em] uppercase text-muted-foreground/40">
                Auth ◆
              </span>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="relative z-10 flex flex-1 items-center justify-center px-6 py-16">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="w-full max-w-sm"
          >
            {children}
          </motion.div>
        </div>

        {/* Bottom status bar */}
        <div className="relative z-10 border-t border-border">
          <div className="container mx-auto px-6 sm:px-10">
            <div
              className="flex items-center justify-between py-3"
              style={{ fontFamily: "'DM Mono', monospace" }}
            >
              <span className="text-[10px] tracking-[0.2em] uppercase text-muted-foreground/30">
                Let's Create v2.0
              </span>
              <span className="text-[10px] tracking-[0.2em] uppercase text-muted-foreground/30">
                Secured ◆
              </span>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}