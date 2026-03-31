// app/auth/sign-up-success/page.tsx
"use client"
 
import { motion } from "framer-motion"
import { Mail01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import Link from "next/link"
import { AuthShell } from "@/components/auth-shell"
 
export default function SignUpSuccessPage() {
  return (
    <AuthShell>
      <div className="flex flex-col gap-0">
        {/* Header */}
        <div className="border border-border border-b-0 bg-card px-6 py-5">
          <div className="flex items-center gap-3 mb-4">
            <span className="inline-block w-5 h-px bg-primary" />
            <span
              className="text-[10px] tracking-[0.3em] uppercase text-primary"
              style={{ fontFamily: "'DM Mono', monospace" }}
            >
              Almost there
            </span>
          </div>
          <h1
            className="text-3xl text-foreground leading-none"
            style={{ fontFamily: "'Instrument Serif', Georgia, serif", fontStyle: "italic" }}
          >
            Check your inbox.
          </h1>
        </div>
 
        {/* Body */}
        <div className="border border-border bg-background px-6 py-8 flex flex-col items-center gap-6 text-center">
          <motion.div
            className="w-14 h-14 flex items-center justify-center border border-primary/30 text-primary"
            animate={{ y: [0, -6, 0] }}
            transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
          >
            <HugeiconsIcon icon={Mail01Icon} size={22} />
          </motion.div>
          <p
            className="text-sm text-muted-foreground leading-relaxed max-w-xs"
            style={{ fontFamily: "'DM Mono', monospace" }}
          >
            We've sent you a confirmation link. Click it to activate your account and start building.
          </p>
          <div
            className="text-xs text-primary/60 bg-primary/5 border border-primary/10 px-4 py-2 w-full"
            style={{ fontFamily: "'DM Mono', monospace" }}
          >
            Check spam if you don't see it within 2 minutes.
          </div>
        </div>
 
        {/* Footer */}
        <div
          className="border border-border border-t-0 bg-card px-6 py-4 flex items-center justify-center gap-2"
          style={{ fontFamily: "'DM Mono', monospace" }}
        >
          <span className="text-[11px] text-muted-foreground/50">Wrong email?</span>
          <Link
            href="/auth/sign-up"
            className="text-[11px] tracking-[0.1em] uppercase text-primary hover:opacity-70 transition-opacity"
          >
            Try again →
          </Link>
        </div>
      </div>
    </AuthShell>
  )
}