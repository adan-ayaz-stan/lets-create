// components/Navigation.tsx
"use client"

import { SHARED_NAV_ITEMS, isNavItemActive } from "@/components/nav-links"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import appConfig from "@/config/app.config"
import { createClient } from "@/lib/client"
import {
  ArrowRight01Icon,
  SourceCodeIcon,
  UnfoldMoreIcon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { motion } from "motion/react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useEffect, useState } from "react"

function UserMenu() {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [email, setEmail] = useState<string | null>(null)

  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getUser().then(({ data: { user } }) => {
      setEmail(user?.email ?? null)
    })
  }, [])

  const handleSignOut = async () => {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push("/auth/login")
    router.refresh()
  }

  const initial = email ? email[0].toUpperCase() : "?"

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex h-8 w-8 items-center justify-center border border-border bg-muted text-xs font-medium text-foreground transition-colors hover:border-primary"
        title={email ?? "User"}
      >
        {initial}
      </button>
      {open && (
        <div
          className="absolute top-10 right-0 z-50 min-w-[190px] border border-border bg-background py-1 shadow-lg"
          onBlur={() => setOpen(false)}
        >
          {email && (
            <div
              className="truncate border-b border-border px-3 py-2 text-[10px] text-muted-foreground uppercase"
              style={{ fontFamily: "'DM Mono', monospace" }}
            >
              {email}
            </div>
          )}
          <button
            onClick={handleSignOut}
            className="flex w-full items-center gap-2 px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            Sign out
          </button>
        </div>
      )}
    </div>
  )
}

export default function Header() {
  const pathname = usePathname()
  const [isOpen, setIsOpen] = useState(false)

  return (
    <motion.header
      initial={{ opacity: 0, y: -16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="fixed top-0 right-0 left-0 z-40 border-b"
      style={{
        borderColor: "hsl(var(--border))",
        backgroundColor:
          "color-mix(in oklch, var(--background) 92%, transparent)",
        backdropFilter: "blur(20px)",
      }}
    >
      <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between px-6 sm:px-10">
        {/* Left: Logo Area */}
        <Link href="/" className="group flex flex-1 items-center gap-3">
          <motion.span
            className="inline-block h-px bg-primary"
            initial={{ width: 20 }}
            whileHover={{ width: 36 }}
            transition={{ duration: 0.25 }}
          />
          <span
            className="text-[10px] text-primary uppercase"
            style={{
              fontFamily: "'DM Mono', monospace",
              letterSpacing: "0.26em",
            }}
          >
            {appConfig.app.name}
          </span>
          <HugeiconsIcon
            icon={SourceCodeIcon}
            size={14}
            className="text-primary/70 transition-colors group-hover:text-primary"
          />
        </Link>

        {/* Center: Desktop Navigation */}
        <nav className="hidden flex-1 items-center justify-center gap-8 md:flex">
          {SHARED_NAV_ITEMS.map((item) => {
            const isActive = isNavItemActive(pathname, item.href)

            return (
              <Link
                key={item.name}
                href={item.href}
                className="group relative py-2"
              >
                <span
                  className={`text-[11px] uppercase transition-colors duration-200 ${
                    isActive
                      ? "text-primary"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                  style={{
                    fontFamily: "'DM Mono', monospace",
                    letterSpacing: "0.2em",
                  }}
                >
                  {item.name}
                </span>

                {isActive && (
                  <motion.div
                    layoutId="nav-underline"
                    className="absolute right-0 bottom-0 left-0 h-px bg-primary"
                    transition={{ type: "spring", stiffness: 400, damping: 30 }}
                  />
                )}

                {!isActive && (
                  <div className="absolute right-0 bottom-0 left-0 h-px origin-left scale-x-0 bg-border transition-transform duration-200 group-hover:scale-x-100" />
                )}
              </Link>
            )
          })}
        </nav>

        {/* Right: User Actions & Mobile Toggle */}
        <div className="flex flex-1 items-center justify-end gap-4">
          <div className="hidden items-center gap-2 sm:flex">
            <motion.div
              className="h-1.5 w-1.5 rounded-full bg-primary/70"
              animate={{ opacity: [1, 0.35, 1] }}
              transition={{ duration: 2, repeat: Infinity }}
            />
            <span
              className="text-[10px] text-muted-foreground uppercase"
              style={{
                fontFamily: "'DM Mono', monospace",
                letterSpacing: "0.2em",
              }}
            >
              Builder online
            </span>
          </div>

          <UserMenu />

          {/* Mobile Navigation Menu */}
          <Sheet open={isOpen} onOpenChange={setIsOpen}>
            <SheetTrigger asChild className="md:hidden">
              <button className="p-1 text-muted-foreground transition-colors hover:text-foreground">
                <HugeiconsIcon icon={UnfoldMoreIcon} size={20} />
              </button>
            </SheetTrigger>
            <SheetContent
              side="right"
              className="border-l border-border bg-background/95 backdrop-blur-xl"
            >
              <SheetHeader>
                <SheetTitle className="sr-only">Navigation Menu</SheetTitle>
              </SheetHeader>
              <div className="mt-8 flex flex-col gap-1">
                {SHARED_NAV_ITEMS.map((item, i) => {
                  const isActive = isNavItemActive(pathname, item.href)

                  return (
                    <Link
                      key={item.name}
                      href={item.href}
                      onClick={() => setIsOpen(false)}
                      className="group flex items-center justify-between border-b border-border py-4"
                    >
                      <span
                        className={`text-lg transition-colors ${
                          isActive
                            ? "text-primary"
                            : "text-foreground group-hover:text-primary"
                        }`}
                        style={{
                          fontFamily: "'Instrument Serif', Georgia, serif",
                          fontStyle: "italic",
                        }}
                      >
                        {item.name}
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
                  )
                })}
              </div>

              <Link
                href="/generation"
                onClick={() => setIsOpen(false)}
                className="mt-10 flex items-center justify-center gap-2 border border-primary bg-primary/10 px-4 py-3 text-[10px] text-primary uppercase transition-colors hover:bg-primary/15"
                style={{
                  fontFamily: "'DM Mono', monospace",
                  letterSpacing: "0.2em",
                }}
              >
                New build
                <HugeiconsIcon icon={ArrowRight01Icon} size={12} />
              </Link>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </motion.header>
  )
}
