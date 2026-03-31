// components/Footer.tsx
"use client"

import Link from "next/link"
import { motion } from "framer-motion"

const FOOTER_LINKS = {
  Product: [
    { label: "Pricing", href: "/pricing" },
    { label: "Changelog", href: "/changelog" },
    { label: "Roadmap", href: "/changelog#roadmap" },
    { label: "Status", href: "/#status" },
  ],
  Company: [
    { label: "About", href: "/about" },
    { label: "Blog", href: "/blog" },
    { label: "Careers", href: "/about#careers" },
    { label: "Press", href: "/about#press" },
  ],
  Legal: [
    { label: "Privacy Policy", href: "/privacy" },
    { label: "Terms of Service", href: "/terms" },
    { label: "Cookie Policy", href: "/privacy#cookies" },
    { label: "Security", href: "/privacy#security" },
  ],
}

const SOCIAL_LINKS = [
  {
    label: "X / Twitter",
    href: "https://twitter.com",
    icon: (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.744l7.737-8.857L1.205 2.25H8.07l4.264 5.638L18.244 2.25zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
      </svg>
    ),
  },
  {
    label: "GitHub",
    href: "https://github.com",
    icon: (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 0C5.374 0 0 5.373 0 12c0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23A11.509 11.509 0 0 1 12 5.803c1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576C20.566 21.797 24 17.3 24 12c0-6.627-5.373-12-12-12z" />
      </svg>
    ),
  },
]

export function Footer() {
  return (
    <footer className="border-t border-border bg-card relative overflow-hidden">
      {/* Subtle grid */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          backgroundImage: `linear-gradient(var(--border) 1px, transparent 1px), linear-gradient(90deg, var(--border) 1px, transparent 1px)`,
          backgroundSize: "80px 80px",
          opacity: 0.18,
        }}
      />

      <div className="relative z-10 container mx-auto px-6 sm:px-10">
        {/* Main grid */}
        <div className="grid grid-cols-1 md:grid-cols-[2fr_1fr_1fr_1fr] gap-12 py-16 md:py-20">

          {/* ── Brand col ───────────────────────────── */}
          <div>
            <Link href="/" className="flex items-center gap-3 group mb-6">
              <motion.span
                className="inline-block h-px bg-primary"
                initial={{ width: 24 }}
                whileHover={{ width: 40 }}
                transition={{ duration: 0.3 }}
              />
              <span
                className="text-[10px] tracking-[0.3em] uppercase text-primary font-medium"
                style={{ fontFamily: "'DM Mono', monospace" }}
              >
                Let's Create
              </span>
            </Link>

            <p
              className="text-sm text-muted-foreground max-w-xs leading-relaxed mb-8"
              style={{ fontFamily: "'DM Mono', monospace" }}
            >
              Describe it. AI builds it. You own every line. The fastest way from
              idea to a live, production-quality website.
            </p>

            {/* Status badge */}
            <div
              className="inline-flex items-center gap-2 border border-border px-3 py-1.5 mb-8"
              style={{ fontFamily: "'DM Mono', monospace" }}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
              <span className="text-[10px] tracking-[0.2em] uppercase text-muted-foreground">
                All systems operational
              </span>
              <span className="text-primary text-[10px]">◆</span>
            </div>

            {/* Social links */}
            <div className="flex items-center gap-3">
              {SOCIAL_LINKS.map((s) => (
                <a
                  key={s.label}
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={s.label}
                  className="w-8 h-8 border border-border flex items-center justify-center text-muted-foreground hover:text-foreground hover:border-muted-foreground transition-colors"
                >
                  {s.icon}
                </a>
              ))}
            </div>
          </div>

          {/* ── Link cols ───────────────────────────── */}
          {Object.entries(FOOTER_LINKS).map(([section, links]) => (
            <div key={section}>
              <h3
                className="text-[10px] tracking-[0.3em] uppercase text-muted-foreground/50 mb-6"
                style={{ fontFamily: "'DM Mono', monospace" }}
              >
                {section}
              </h3>
              <ul className="flex flex-col gap-3">
                {links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-[12px] tracking-[0.05em] text-muted-foreground hover:text-foreground transition-colors duration-150"
                      style={{ fontFamily: "'DM Mono', monospace" }}
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* ── Bottom bar ──────────────────────────────── */}
        <div
          className="flex flex-col sm:flex-row items-center justify-between gap-3 py-6 border-t border-border"
          style={{ fontFamily: "'DM Mono', monospace" }}
        >
          <span className="text-[10px] tracking-[0.2em] uppercase text-muted-foreground/40">
            © {new Date().getFullYear()} Let's Create. All rights reserved.
          </span>
          <span className="text-[10px] tracking-[0.2em] uppercase text-muted-foreground/40">
            Built with AI &nbsp;·&nbsp; Shipped with love &nbsp;◆
          </span>
        </div>
      </div>
    </footer>
  )
}
