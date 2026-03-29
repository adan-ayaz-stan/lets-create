"use client"

import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import appConfig from "@/config/app.config"
import { createClient } from "@/lib/client"
import { SourceCodeIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { LogOut, User } from "lucide-react"
import { Menu } from "lucide-react"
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
        className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-600 text-xs font-bold text-white hover:bg-blue-500 transition-colors"
        title={email ?? "User"}
      >
        {initial}
      </button>
      {open && (
        <div
          className="absolute right-0 top-10 z-50 min-w-[180px] rounded-lg border border-white/10 bg-[#020c1e]/95 py-1 shadow-xl backdrop-blur-xl"
          onBlur={() => setOpen(false)}
        >
          {email && (
            <div className="px-3 py-2 text-[11px] text-slate-400 truncate border-b border-white/10">
              {email}
            </div>
          )}
          <button
            onClick={handleSignOut}
            className="flex w-full items-center gap-2 px-3 py-2 text-sm text-slate-300 hover:bg-white/5 hover:text-white transition-colors"
          >
            <LogOut size={14} />
            Sign out
          </button>
        </div>
      )}
    </div>
  )
}


const navItems = [
  {
    name: "Home",
    href: "/",
    absolute: true,
  },
  {
    name: "PRD Generator",
    href: "/chatbot",
    absolute: true,
  },
  {
    name: "Website Builder",
    href: "/",
    external: false,
  },
  {
    name: "Agent Builder",
    href: "/agent-builder",
    absolute: true,
  },
  {
    name: "Pricing",
    href: "/payment",
    absolute: true,
  },
]

export default function Header() {
  const pathname = usePathname()
  const [isOpen, setIsOpen] = useState(false)

  return (
    <motion.header
      initial={{ opacity: 0, y: -16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="relative z-10 flex items-center justify-between border-b px-6 py-4"
      style={{
        background: "rgba(2, 12, 30, 0.7)",
        borderColor: "rgba(59, 130, 246, 0.15)",
        backdropFilter: "blur(12px)",
      }}
    >
      {/* Left: Logo Area */}
      <div className="flex flex-1 items-center gap-3">
        <motion.div
          className="flex h-8 w-8 items-center justify-center rounded-lg"
          style={{ background: "linear-gradient(135deg, #1d4ed8, #0ea5e9)" }}
          whileHover={{ scale: 1.1, rotate: 5 }}
          transition={{ type: "spring", stiffness: 400 }}
        >
          <HugeiconsIcon
            icon={SourceCodeIcon}
            size={16}
            className="text-white"
          />
        </motion.div>
        <span
          className="font-bold tracking-tight"
          style={{
            background: "linear-gradient(90deg, #e2e8f0, #93c5fd)",
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
          }}
        >
          {appConfig.app.name}
        </span>
      </div>

      {/* Center: Desktop Navigation */}
      <nav className="hidden flex-1 items-center justify-center gap-2 md:flex">
        {navItems.map((item) => {
          const isRootAppLink = Boolean(item.absolute)
          const isActive =
            item.absolute && item.href === "/"
              ? false
              : item.href === "/chatbot"
                ? pathname === "/chatbot" || pathname.startsWith("/chatbot/")
                : pathname === item.href

          const isNewTab = item.href === "/agent-builder"

          if (isRootAppLink) {
            return (
              <a
                key={item.name}
                href={item.href}
                {...(isNewTab || item.external
                  ? { target: "_blank", rel: "noopener noreferrer" }
                  : {})}
                className="group relative px-4 py-2"
              >
                <span
                  className={`text-sm whitespace-nowrap transition-colors duration-200 ${
                    isActive
                      ? "text-blue-400"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {item.name}
                </span>

                {isActive && (
                  <motion.div
                    layoutId="nav-underline"
                    className="absolute right-4 bottom-0 left-4 h-px bg-blue-500"
                    transition={{ type: "spring", stiffness: 400, damping: 30 }}
                  />
                )}

                {!isActive && (
                  <div className="absolute right-4 bottom-0 left-4 h-px origin-left scale-x-0 bg-slate-500 transition-transform duration-200 group-hover:scale-x-100" />
                )}
              </a>
            )
          }

          return (
            <Link
              key={item.name}
              href={item.href}
              {...(isNewTab || item.external
                ? { target: "_blank", rel: "noopener noreferrer" }
                : {})}
              className="group relative px-4 py-2"
            >
              <span
                className={`text-sm whitespace-nowrap transition-colors duration-200 ${
                  isActive
                    ? "text-blue-400"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {item.name}
              </span>

              {isActive && (
                <motion.div
                  layoutId="nav-underline"
                  className="absolute right-4 bottom-0 left-4 h-px bg-blue-500"
                  transition={{ type: "spring", stiffness: 400, damping: 30 }}
                />
              )}

              {!isActive && (
                <div className="absolute right-4 bottom-0 left-4 h-px origin-left scale-x-0 bg-slate-500 transition-transform duration-200 group-hover:scale-x-100" />
              )}
            </Link>
          )
        })}
      </nav>

      {/* Right: User Actions & Mobile Toggle */}
      <div className="flex flex-1 items-center justify-end gap-4">
        <div className="hidden items-center gap-2 sm:flex">
          <motion.div
            className="h-2 w-2 rounded-full bg-emerald-400"
            animate={{ opacity: [1, 0.3, 1] }}
            transition={{ duration: 2, repeat: Infinity }}
          />
          <span className="text-xs font-medium" style={{ color: "#94a3b8" }}>
            Live
          </span>
        </div>
        <span className="hidden text-sm sm:block" style={{ color: "#64748b" }}>
          {/* {userEmail} */}
        </span>

        <UserMenu />

        {/* Mobile Navigation Menu */}
        <Sheet open={isOpen} onOpenChange={setIsOpen}>
          <SheetTrigger asChild className="md:hidden">
            <button className="text-slate-400 hover:text-slate-200">
              <Menu size={24} />
            </button>
          </SheetTrigger>
          <SheetContent
            side="right"
            className="border-l border-blue-900/30 bg-[#020c1e]/95 backdrop-blur-xl"
          >
            <SheetHeader>
              <SheetTitle className="sr-only">Navigation Menu</SheetTitle>
            </SheetHeader>
            <div className="mt-8 flex flex-col gap-6">
              {navItems.map((item) => {
                const isRootAppLink = Boolean(item.absolute)
                const isActive =
                  item.absolute && item.href === "/"
                    ? false
                    : item.href === "/chatbot"
                      ? pathname === "/chatbot" ||
                        pathname.startsWith("/chatbot/")
                      : pathname === item.href

                if (isRootAppLink) {
                  return (
                    <a
                      key={item.name}
                      href={item.href}
                      onClick={() => setIsOpen(false)}
                      className={`text-lg font-medium transition-colors ${
                        isActive
                          ? "text-blue-400"
                          : "text-slate-300 hover:text-white"
                      }`}
                    >
                      {item.name}
                    </a>
                  )
                }

                return (
                  <Link
                    key={item.name}
                    href={item.href}
                    onClick={() => setIsOpen(false)}
                    className={`text-lg font-medium transition-colors ${
                      isActive
                        ? "text-blue-400"
                        : "text-slate-300 hover:text-white"
                    }`}
                  >
                    {item.name}
                  </Link>
                )
              })}
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </motion.header>
  )
}
