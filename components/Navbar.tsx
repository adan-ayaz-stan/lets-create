"use client"

import { motion, AnimatePresence } from "framer-motion"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useState } from "react"
import { createClient } from "@/lib/client"
import { ArrowRight, Menu, X } from "lucide-react"

const NAV_LINKS = [
  { label: "Product", href: "/#capabilities" },
  { label: "Pricing", href: "/pricing" },
  { label: "Blog", href: "/blog" },
  { label: "About", href: "/about" },
]

function useScrolled(threshold = 10) {
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const handler = () => setScrolled(window.scrollY > threshold)
    window.addEventListener("scroll", handler, { passive: true })
    return () => window.removeEventListener("scroll", handler)
  }, [threshold])
  return scrolled
}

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

export function Navbar() {
  const scrolled = useScrolled()
  const [mobileOpen, setMobileOpen] = useState(false)
  const isLoggedIn = useSession()
  const pathname = usePathname()

  // Close mobile menu on navigation
  useEffect(() => setMobileOpen(false), [pathname])

  return (
    <>
      <header
        className="fixed top-0 left-0 right-0 z-50 transition-all duration-300"
        style={{
          borderBottom: scrolled ? "1px solid var(--border)" : "1px solid transparent",
          backgroundColor: scrolled
            ? "color-mix(in oklch, var(--background) 85%, transparent)"
            : "transparent",
          backdropFilter: scrolled ? "blur(20px)" : "none",
        }}
      >
        <div className="container mx-auto px-6 sm:px-10">
          <div
            className="flex items-center justify-between h-14"
            style={{ fontFamily: "'DM Mono', monospace" }}
          >
            {/* ── Logo ─────────────────────────────────────── */}
            <Link href="/" className="flex items-center gap-3 group flex-shrink-0">
              <motion.span
                className="inline-block h-px bg-primary"
                initial={{ width: 24 }}
                whileHover={{ width: 40 }}
                transition={{ duration: 0.3 }}
              />
              <span className="text-[10px] tracking-[0.3em] uppercase text-primary font-medium">
                Let's Create
              </span>
            </Link>

            {/* ── Desktop Nav ───────────────────────────────── */}
            <nav className="hidden md:flex items-center gap-8">
              {NAV_LINKS.map((link) => {
                const active = pathname === link.href || (link.href !== "/" && pathname.startsWith(link.href))
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`text-[11px] tracking-[0.2em] uppercase transition-colors duration-200 ${
                      active
                        ? "text-primary"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {link.label}
                  </Link>
                )
              })}
            </nav>

            {/* ── Desktop CTA ───────────────────────────────── */}
            <div className="hidden md:flex items-center gap-4">
              {isLoggedIn === false && (
                <Link
                  href="/auth/login"
                  className="text-[11px] tracking-[0.2em] uppercase text-muted-foreground hover:text-foreground transition-colors"
                >
                  Sign In
                </Link>
              )}
              <Link href={isLoggedIn ? "/projects" : "/auth/login"}>
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="group flex items-center gap-2 px-5 py-2 text-[10px] tracking-[0.2em] uppercase bg-primary text-primary-foreground hover:opacity-90 transition-opacity"
                >
                  {isLoggedIn ? "Dashboard" : "Start Building"}
                  <ArrowRight className="h-3 w-3 group-hover:translate-x-0.5 transition-transform" />
                </motion.button>
              </Link>
            </div>

            {/* ── Mobile Toggle ─────────────────────────────── */}
            <button
              className="md:hidden text-muted-foreground hover:text-foreground transition-colors p-1"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Toggle menu"
            >
              {mobileOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>
      </header>

      {/* ── Mobile Menu ─────────────────────────────────── */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-40 flex flex-col pt-14"
            style={{
              backgroundColor: "color-mix(in oklch, var(--background) 97%, transparent)",
              backdropFilter: "blur(24px)",
            }}
          >
            {/* Grid bg */}
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                backgroundImage: `linear-gradient(var(--border) 1px, transparent 1px), linear-gradient(90deg, var(--border) 1px, transparent 1px)`,
                backgroundSize: "80px 80px",
                opacity: 0.25,
              }}
            />

            <div className="relative z-10 flex flex-col h-full container mx-auto px-6 py-10">
              <nav className="flex flex-col gap-1 flex-1">
                {NAV_LINKS.map((link, i) => (
                  <motion.div
                    key={link.href}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.06 }}
                  >
                    <Link
                      href={link.href}
                      className="flex items-center justify-between py-5 border-b border-border group"
                    >
                      <span
                        className="text-2xl text-foreground group-hover:text-primary transition-colors"
                        style={{ fontFamily: "'Instrument Serif', Georgia, serif", fontStyle: "italic" }}
                      >
                        {link.label}
                      </span>
                      <span
                        className="text-[10px] tracking-[0.2em] uppercase text-muted-foreground/40"
                        style={{ fontFamily: "'DM Mono', monospace" }}
                      >
                        {String(i + 1).padStart(2, "0")} —
                      </span>
                    </Link>
                  </motion.div>
                ))}
              </nav>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
                className="flex flex-col gap-3 pb-6"
              >
                {isLoggedIn === false && (
                  <Link
                    href="/auth/login"
                    className="text-center py-3 border border-border text-[11px] tracking-[0.2em] uppercase text-muted-foreground hover:text-foreground hover:border-muted-foreground transition-colors"
                    style={{ fontFamily: "'DM Mono', monospace" }}
                  >
                    Sign In
                  </Link>
                )}
                <Link href={isLoggedIn ? "/projects" : "/auth/login"}>
                  <button
                    className="w-full py-3 bg-primary text-primary-foreground text-[11px] tracking-[0.2em] uppercase"
                    style={{ fontFamily: "'DM Mono', monospace" }}
                  >
                    {isLoggedIn ? "Go to Dashboard →" : "Start Building →"}
                  </button>
                </Link>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
