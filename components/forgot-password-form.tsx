// components/forgot-password-form.tsx
"use client"
 
import { useState } from "react"
import Link from "next/link"
import { motion, AnimatePresence } from "framer-motion"
import { ArrowRight01Icon, Loading03Icon, Mail01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { cn } from "@/lib/utils"
import { createClient } from "@/lib/client"
import { AuthShell } from "@/components/auth-shell"
 
export function ForgotPasswordForm({ className, ...props }: React.ComponentPropsWithoutRef<"div">) {
  const [email, setEmail] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [focused, setFocused] = useState(false)
 
  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    const supabase = createClient()
    setIsLoading(true)
    setError(null)
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/update-password`,
      })
      if (error) throw error
      setSuccess(true)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "An error occurred")
    } finally {
      setIsLoading(false)
    }
  }
 
  if (success) {
    return (
      <div className={cn("flex flex-col gap-0", className)} {...props}>
        <div className="border border-border border-b-0 bg-card px-6 py-5">
          <div className="flex items-center gap-3 mb-4">
            <span className="inline-block w-5 h-px bg-primary" />
            <span className="text-[10px] tracking-[0.3em] uppercase text-primary" style={{ fontFamily: "'DM Mono', monospace" }}>
              Email sent
            </span>
          </div>
          <h1 className="text-3xl text-foreground leading-none" style={{ fontFamily: "'Instrument Serif', Georgia, serif", fontStyle: "italic" }}>
            Check your inbox.
          </h1>
        </div>
        <div className="border border-border bg-background px-6 py-8 flex flex-col items-center gap-6 text-center">
          <motion.div
            className="w-14 h-14 flex items-center justify-center border border-primary/30 text-primary"
            animate={{ y: [0, -6, 0] }}
            transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
          >
            <HugeiconsIcon icon={Mail01Icon} size={22} />
          </motion.div>
          <p className="text-sm text-muted-foreground leading-relaxed max-w-xs" style={{ fontFamily: "'DM Mono', monospace" }}>
            If an account exists for that email, you'll receive a password reset link shortly.
          </p>
        </div>
        <div className="border border-border border-t-0 bg-card px-6 py-4 flex items-center justify-center gap-2" style={{ fontFamily: "'DM Mono', monospace" }}>
          <Link href="/auth/login" className="text-[11px] tracking-[0.1em] uppercase text-primary hover:opacity-70 transition-opacity">
            ← Back to sign in
          </Link>
        </div>
      </div>
    )
  }
 
  return (
    <div className={cn("flex flex-col gap-0", className)} {...props}>
      {/* Header */}
      <div className="border border-border border-b-0 bg-card px-6 py-5">
        <div className="flex items-center gap-3 mb-4">
          <span className="inline-block w-5 h-px bg-primary" />
          <span className="text-[10px] tracking-[0.3em] uppercase text-primary" style={{ fontFamily: "'DM Mono', monospace" }}>
            Reset password
          </span>
        </div>
        <h1 className="text-3xl text-foreground leading-none" style={{ fontFamily: "'Instrument Serif', Georgia, serif", fontStyle: "italic" }}>
          Forgot your password?
        </h1>
        <p className="text-xs text-muted-foreground mt-2" style={{ fontFamily: "'DM Mono', monospace" }}>
          We'll send a reset link to your email.
        </p>
      </div>
 
      {/* Form */}
      <div className="border border-border bg-background px-6 py-6">
        <form onSubmit={handleForgotPassword} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <label htmlFor="email" className="text-[10px] tracking-[0.2em] uppercase text-muted-foreground" style={{ fontFamily: "'DM Mono', monospace" }}>
              Email
            </label>
            <div className={`flex items-center gap-3 border bg-card px-4 py-3 transition-colors duration-200 ${focused ? "border-primary/60" : "border-border"}`}>
              <input
                id="email" type="email" placeholder="you@example.com"
                required value={email}
                onChange={(e) => setEmail(e.target.value)}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground/40 outline-none"
                style={{ fontFamily: "'DM Mono', monospace" }}
              />
            </div>
          </div>
 
          <AnimatePresence>
            {error && (
              <motion.p
                initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
                className="text-[11px] tracking-[0.1em] text-destructive border border-destructive/20 bg-destructive/5 px-3 py-2"
                style={{ fontFamily: "'DM Mono', monospace" }}
              >
                {error}
              </motion.p>
            )}
          </AnimatePresence>
 
          <motion.button
            type="submit" disabled={isLoading}
            whileHover={isLoading ? {} : { scale: 1.01 }}
            whileTap={isLoading ? {} : { scale: 0.99 }}
            className="group w-full flex items-center justify-center gap-3 px-6 py-3.5 text-sm bg-primary text-primary-foreground hover:opacity-90 transition-opacity disabled:opacity-60"
            style={{ fontFamily: "'DM Mono', monospace" }}
          >
            {isLoading ? (
              <>
                <motion.div animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: "linear" }}>
                  <HugeiconsIcon icon={Loading03Icon} size={14} />
                </motion.div>
                Sending...
              </>
            ) : (
              <>
                Send reset link
                <HugeiconsIcon icon={ArrowRight01Icon} size={14} className="group-hover:translate-x-0.5 transition-transform" />
              </>
            )}
          </motion.button>
        </form>
      </div>
 
      {/* Footer */}
      <div className="border border-border border-t-0 bg-card px-6 py-4 flex items-center justify-center gap-2" style={{ fontFamily: "'DM Mono', monospace" }}>
        <Link href="/auth/login" className="text-[11px] tracking-[0.1em] uppercase text-primary hover:opacity-70 transition-opacity">
          ← Back to sign in
        </Link>
      </div>
    </div>
  )
}
 