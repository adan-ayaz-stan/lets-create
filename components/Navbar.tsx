// components/Navbar.tsx
"use client"

import { SHARED_NAV_ITEMS, isNavItemActive } from "@/components/nav-links"
import { createClient } from "@/lib/client"
import {
  ArrowRight01Icon,
  Cancel01Icon,
  UnfoldMoreIcon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { AnimatePresence, motion } from "framer-motion"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useState } from "react"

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
        className="fixed top-0 right-0 left-0 z-50 transition-all duration-300"
        style={{
          borderBottom: scrolled
            ? "1px solid var(--border)"
            : "1px solid transparent",
          backgroundColor: scrolled
            ? "color-mix(in oklch, var(--background) 85%, transparent)"
            : "transparent",
          backdropFilter: scrolled ? "blur(20px)" : "none",
        }}
      >
        <div className="container mx-auto px-6 sm:px-10">
          <div
            className="flex h-14 items-center justify-between"
            style={{ fontFamily: "'DM Mono', monospace" }}
          >
            {/* ── Logo ─────────────────────────────────────── */}
            <Link href="/" className="group flex shrink-0 items-center gap-3">
              <motion.span
                className="inline-block h-px bg-primary"
                initial={{ width: 24 }}
                whileHover={{ width: 40 }}
                transition={{ duration: 0.3 }}
              />
              <span className="text-[10px] font-medium tracking-[0.3em] text-primary uppercase">
                Let's Create
              </span>
            </Link>

            {/* ── Desktop Nav ───────────────────────────────── */}
            <nav className="hidden items-center gap-8 md:flex">
              {SHARED_NAV_ITEMS.map((link) => {
                const active = isNavItemActive(pathname, link.href)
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
                    {link.name}
                  </Link>
                )
              })}
            </nav>

            {/* ── Desktop CTA ───────────────────────────────── */}
            <div className="hidden items-center gap-4 md:flex">
              {isLoggedIn === false && (
                <Link
                  href="/auth/login"
                  className="text-[11px] tracking-[0.2em] text-muted-foreground uppercase transition-colors hover:text-foreground"
                >
                  Sign In
                </Link>
              )}
              <Link href={isLoggedIn ? "/projects" : "/auth/login"}>
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="group flex items-center gap-2 bg-primary px-5 py-2 text-[10px] tracking-[0.2em] text-primary-foreground uppercase transition-opacity hover:opacity-90"
                >
                  {isLoggedIn ? "Dashboard" : "Start Building"}
                  <HugeiconsIcon
                    icon={ArrowRight01Icon}
                    size={12}
                    className="transition-transform group-hover:translate-x-0.5"
                  />
                </motion.button>
              </Link>
            </div>

            {/* ── Mobile Toggle ─────────────────────────────── */}
            <button
              className="p-1 text-muted-foreground transition-colors hover:text-foreground md:hidden"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Toggle menu"
            >
              {mobileOpen ? (
                <HugeiconsIcon icon={Cancel01Icon} size={18} />
              ) : (
                <HugeiconsIcon icon={UnfoldMoreIcon} size={18} />
              )}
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
              backgroundColor:
                "color-mix(in oklch, var(--background) 97%, transparent)",
              backdropFilter: "blur(24px)",
            }}
          >
            {/* Grid bg */}
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                backgroundImage: `linear-gradient(var(--border) 1px, transparent 1px), linear-gradient(90deg, var(--border) 1px, transparent 1px)`,
                backgroundSize: "80px 80px",
                opacity: 0.25,
              }}
            />

            <div className="relative z-10 container mx-auto flex h-full flex-col px-6 py-10">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
                className="flex flex-1 flex-col gap-3 pb-6"
              >
                {isLoggedIn === false && (
                  <Link
                    href="/auth/login"
                    className="border border-border py-3 text-center text-[11px] tracking-[0.2em] text-muted-foreground uppercase transition-colors hover:border-muted-foreground hover:text-foreground"
                    style={{ fontFamily: "'DM Mono', monospace" }}
                  >
                    Sign In
                  </Link>
                )}
                <nav className="flex flex-col gap-1">
                  {SHARED_NAV_ITEMS.map((link, i) => {
                    const active = isNavItemActive(pathname, link.href)
                    return (
                      <motion.div
                        key={link.href}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: i * 0.06 }}
                      >
                        <Link
                          href={link.href}
                          className="group flex items-center justify-between border-b border-border py-4"
                        >
                          <span
                            className={`text-lg transition-colors ${
                              active
                                ? "text-primary"
                                : "text-foreground group-hover:text-primary"
                            }`}
                            style={{
                              fontFamily: "'Instrument Serif', Georgia, serif",
                              fontStyle: "italic",
                            }}
                          >
                            {link.name}
                          </span>
                          <span
                            className="text-[10px] text-muted-foreground/50 uppercase"
                            style={{
                              fontFamily: "'DM Mono', monospace",
                              letterSpacing: "0.2em",
                            }}
                          >
                            {String(i + 1).padStart(2, "0")}
                          </span>
                        </Link>
                      </motion.div>
                    )
                  })}
                </nav>
                <Link href={isLoggedIn ? "/projects" : "/auth/login"}>
                  <button
                    className="w-full bg-primary py-3 text-[11px] tracking-[0.2em] text-primary-foreground uppercase"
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
