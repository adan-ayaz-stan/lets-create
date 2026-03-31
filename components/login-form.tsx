// components/login-form.tsx
"use client"

import { useRouter } from "next/navigation"
import { useState } from "react"
import Link from "next/link"
import { motion, AnimatePresence } from "framer-motion"
import { Mail01Icon, LockPasswordIcon, ArrowRight01Icon, Loading03Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { cn } from "@/lib/utils"
import { createClient } from "@/lib/client"
import { AuthShell } from "@/components/auth-shell"

/* ─── Shared field component ─────────────────────────────────────────── */
function AuthField({
  id, label, type, placeholder, value, onChange, suffix,
}: {
  id: string
  label: string
  type: string
  placeholder?: string
  value: string
  onChange: (v: string) => void
  suffix?: React.ReactNode
}) {
  const [focused, setFocused] = useState(false)

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <label
          htmlFor={id}
          className="text-[10px] tracking-[0.2em] uppercase text-muted-foreground"
          style={{ fontFamily: "'DM Mono', monospace" }}
        >
          {label}
        </label>
        {suffix}
      </div>
      <div
        className={cn(
          "flex items-center gap-3 border bg-card px-4 py-3 transition-colors duration-200",
          focused ? "border-primary/60" : "border-border"
        )}
      >
        <input
          id={id}
          type={type}
          placeholder={placeholder}
          required
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground/40 outline-none"
          style={{ fontFamily: "'DM Mono', monospace" }}
        />
      </div>
    </div>
  )
}

/* ─── Auth button ─────────────────────────────────────────────────────── */
function AuthButton({ isLoading, label, loadingLabel }: { isLoading: boolean; label: string; loadingLabel: string }) {
  return (
    <motion.button
      type="submit"
      disabled={isLoading}
      whileHover={isLoading ? {} : { scale: 1.01 }}
      whileTap={isLoading ? {} : { scale: 0.99 }}
      className="group relative w-full flex items-center justify-center gap-3 px-6 py-3.5 text-sm bg-primary text-primary-foreground hover:opacity-90 transition-opacity disabled:opacity-60"
      style={{ fontFamily: "'DM Mono', monospace" }}
    >
      {isLoading ? (
        <>
          <motion.div animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: "linear" }}>
            <HugeiconsIcon icon={Loading03Icon} size={14} />
          </motion.div>
          {loadingLabel}
        </>
      ) : (
        <>
          {label}
          <HugeiconsIcon icon={ArrowRight01Icon} size={14} className="group-hover:translate-x-0.5 transition-transform" />
        </>
      )}
    </motion.button>
  )
}

/* ─── Error message ──────────────────────────────────────────────────── */
function ErrorMsg({ message }: { message: string | null }) {
  return (
    <AnimatePresence>
      {message && (
        <motion.p
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          className="text-[11px] tracking-[0.1em] text-destructive border border-destructive/20 bg-destructive/5 px-3 py-2"
          style={{ fontFamily: "'DM Mono', monospace" }}
        >
          {message}
        </motion.p>
      )}
    </AnimatePresence>
  )
}

/* ─── Login Form ─────────────────────────────────────────────────────── */
export function LoginForm({ className, ...props }: React.ComponentPropsWithoutRef<"div">) {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const router = useRouter()

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    const supabase = createClient()
    setIsLoading(true)
    setError(null)
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) throw error
      router.push("/projects")
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "An error occurred")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className={cn("flex flex-col gap-0", className)} {...props}>
      {/* Header */}
      <div className="border border-border border-b-0 bg-card px-6 py-5">
        <div className="flex items-center gap-3 mb-4">
          <span className="inline-block w-5 h-px bg-primary" />
          <span
            className="text-[10px] tracking-[0.3em] uppercase text-primary"
            style={{ fontFamily: "'DM Mono', monospace" }}
          >
            Sign in
          </span>
        </div>
        <h1
          className="text-3xl text-foreground leading-none"
          style={{ fontFamily: "'Instrument Serif', Georgia, serif", fontStyle: "italic" }}
        >
          Welcome back.
        </h1>
        <p
          className="text-xs text-muted-foreground mt-2"
          style={{ fontFamily: "'DM Mono', monospace" }}
        >
          Enter your credentials to continue.
        </p>
      </div>

      {/* Form body */}
      <div className="border border-border bg-background px-6 py-6">
        <form onSubmit={handleLogin} className="flex flex-col gap-4">
          <AuthField
            id="email" label="Email" type="email"
            placeholder="you@example.com"
            value={email} onChange={setEmail}
          />
          <AuthField
            id="password" label="Password" type="password"
            value={password} onChange={setPassword}
            suffix={
              <Link
                href="/auth/forgot-password"
                className="text-[10px] tracking-[0.1em] uppercase text-muted-foreground/50 hover:text-primary transition-colors"
                style={{ fontFamily: "'DM Mono', monospace" }}
              >
                Forgot?
              </Link>
            }
          />
          <ErrorMsg message={error} />
          <AuthButton isLoading={isLoading} label="Sign in" loadingLabel="Signing in..." />
        </form>
      </div>

      {/* Footer */}
      <div
        className="border border-border border-t-0 bg-card px-6 py-4 flex items-center justify-center gap-2"
        style={{ fontFamily: "'DM Mono', monospace" }}
      >
        <span className="text-[11px] text-muted-foreground/50">No account?</span>
        <Link
          href="/auth/sign-up"
          className="text-[11px] tracking-[0.1em] uppercase text-primary hover:opacity-70 transition-opacity"
        >
          Sign up →
        </Link>
      </div>
    </div>
  )
}

/* ─── Page wrapper ───────────────────────────────────────────────────── */
