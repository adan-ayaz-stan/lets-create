// components/update-password-form.tsx
"use client"
 
import { useRouter } from "next/navigation"
import { useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { ArrowRight01Icon, Loading03Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { cn } from "@/lib/utils"
import { createClient } from "@/lib/client"
import { AuthShell } from "@/components/auth-shell"
 
export function UpdatePasswordForm({ className, ...props }: React.ComponentPropsWithoutRef<"div">) {
  const [password, setPassword] = useState("")
  const [confirm, setConfirm] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [focusedField, setFocusedField] = useState<string | null>(null)
  const router = useRouter()
 
  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (password !== confirm) {
      setError("Passwords do not match")
      return
    }
    const supabase = createClient()
    setIsLoading(true)
    setError(null)
    try {
      const { error } = await supabase.auth.updateUser({ password })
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
          <span className="text-[10px] tracking-[0.3em] uppercase text-primary" style={{ fontFamily: "'DM Mono', monospace" }}>
            New password
          </span>
        </div>
        <h1 className="text-3xl text-foreground leading-none" style={{ fontFamily: "'Instrument Serif', Georgia, serif", fontStyle: "italic" }}>
          Reset your password.
        </h1>
        <p className="text-xs text-muted-foreground mt-2" style={{ fontFamily: "'DM Mono', monospace" }}>
          Choose something strong and memorable.
        </p>
      </div>
 
      {/* Form */}
      <div className="border border-border bg-background px-6 py-6">
        <form onSubmit={handleUpdate} className="flex flex-col gap-4">
          {(["password", "confirm"] as const).map((field) => (
            <div key={field} className="flex flex-col gap-2">
              <label
                htmlFor={field}
                className="text-[10px] tracking-[0.2em] uppercase text-muted-foreground"
                style={{ fontFamily: "'DM Mono', monospace" }}
              >
                {field === "password" ? "New password" : "Confirm password"}
              </label>
              <div className={`flex items-center gap-3 border bg-card px-4 py-3 transition-colors duration-200 ${focusedField === field ? "border-primary/60" : "border-border"}`}>
                <input
                  id={field} type="password" required
                  value={field === "password" ? password : confirm}
                  onChange={(e) => field === "password" ? setPassword(e.target.value) : setConfirm(e.target.value)}
                  onFocus={() => setFocusedField(field)}
                  onBlur={() => setFocusedField(null)}
                  className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground/40 outline-none"
                  style={{ fontFamily: "'DM Mono', monospace" }}
                />
              </div>
            </div>
          ))}
 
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
                Saving...
              </>
            ) : (
              <>
                Save new password
                <HugeiconsIcon icon={ArrowRight01Icon} size={14} className="group-hover:translate-x-0.5 transition-transform" />
              </>
            )}
          </motion.button>
        </form>
      </div>
    </div>
  )
}
 