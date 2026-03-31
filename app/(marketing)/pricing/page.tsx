// app/(marketing)/pricing/page.tsx
import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Pricing",
  description: "Simple, transparent pricing. Start free. Scale as you grow. No surprises, ever.",
}

const PLANS = [
  {
    id: "free",
    name: "Free",
    price: "$0",
    period: "",
    tagline: "Start building today",
    tag: "No CC required",
    cta: "Start Building",
    href: "/auth/sign-up",
    featured: false,
    features: [
      "3 projects",
      "10 AI messages / project",
      "Live preview",
      "Code export",
      "Community support",
    ],
    missing: [
      "Custom domain deploy",
      "Unlimited iterations",
      "Priority AI queue",
      "Team collaboration",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    price: "$19",
    period: "/ month",
    tagline: "For serious builders",
    tag: "Most popular",
    cta: "Start Pro Trial",
    href: "/auth/sign-up?plan=pro",
    featured: true,
    features: [
      "Unlimited projects",
      "Unlimited AI messages",
      "Live preview + hot reload",
      "One-click Vercel deploy",
      "Custom domain support",
      "Code export (all files)",
      "Priority AI queue",
      "Email support",
    ],
    missing: [
      "Team collaboration",
    ],
  },
  {
    id: "team",
    name: "Team",
    price: "$49",
    period: "/ month",
    tagline: "Built for teams shipping fast",
    tag: "Per workspace",
    cta: "Contact Sales",
    href: "/about#contact",
    featured: false,
    features: [
      "Everything in Pro",
      "Up to 10 team members",
      "Shared project workspace",
      "Role-based access control",
      "Shared AI message pool",
      "Audit logs",
      "SSO / SAML (coming soon)",
      "Dedicated support",
    ],
    missing: [],
  },
]

const FAQ = [
  {
    q: "What counts as an AI message?",
    a: "Every time you send a prompt to the builder — whether it creates new components, edits existing ones, or answers a question — that counts as one message. AI tool calls made internally (e.g., file writes) do not count against your quota.",
  },
  {
    q: "Can I export my code at any time?",
    a: "Yes. Every plan includes full code export. You own your code — always. It's standard React / Next.js / Tailwind, so you can take it anywhere.",
  },
  {
    q: "What happens if I exceed my message limit?",
    a: "On the Free plan, you'll be prompted to upgrade once you hit the per-project limit. We'll never delete your project — you can always read and export your existing code.",
  },
  {
    q: "Is there a free trial for Pro?",
    a: "Yes. Pro includes a 7-day free trial — no credit card required to start. You'll only be charged if you decide to continue after the trial.",
  },
  {
    q: "Do you offer refunds?",
    a: "We offer a full refund within the first 14 days of a paid subscription, no questions asked. Contact us at support@letscreate.dev.",
  },
]

export default function PricingPage() {
  return (
    <div className="min-h-screen overflow-x-hidden bg-background text-foreground relative">

      {/* ── Page Hero ──────────────────────────────────────────────── */}
      <section className="relative overflow-hidden border-b border-border py-24 md:py-32">
        {/* Grid bg */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage: `linear-gradient(var(--border) 1px, transparent 1px), linear-gradient(90deg, var(--border) 1px, transparent 1px)`,
            backgroundSize: "80px 80px",
            opacity: 0.35,
          }}
        />
        {/* Glow */}
        <div
          className="absolute -top-40 left-1/2 -translate-x-1/2 w-[700px] h-[400px] pointer-events-none"
          style={{
            background: "radial-gradient(ellipse, hsl(var(--primary)) 0%, transparent 65%)",
            opacity: 0.06,
          }}
        />

        <div className="container mx-auto px-6 sm:px-10 relative z-10 text-center">
          <div className="flex items-center justify-center gap-3 mb-6">
            <span className="inline-block w-8 h-px bg-primary" />
            <span
              className="text-[10px] tracking-[0.3em] uppercase text-primary"
              style={{ fontFamily: "'DM Mono', monospace" }}
            >
              Pricing — Simple &amp; Transparent
            </span>
            <span className="inline-block w-8 h-px bg-primary" />
          </div>

          <h1
            className="display-serif leading-none text-foreground mb-6"
            style={{ fontSize: "clamp(3rem, 7vw, 6rem)" }}
          >
            One tool.{" "}
            <span className="text-primary">Three plans.</span>
            <br />
            Zero surprises.
          </h1>

          <p
            className="text-sm text-muted-foreground max-w-md mx-auto leading-relaxed"
            style={{ fontFamily: "'DM Mono', monospace" }}
          >
            Start free, upgrade when you're ready. All plans include full code
            ownership — no vendor lock-in, ever.
          </p>
        </div>
      </section>

      {/* ── Plans ──────────────────────────────────────────────────── */}
      <section className="container mx-auto px-6 sm:px-10 py-20 md:py-28">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-0 border border-border">
          {PLANS.map((plan, i) => (
            <div
              key={plan.id}
              className={`relative flex flex-col p-8 ${
                i < PLANS.length - 1 ? "md:border-r border-border border-b md:border-b-0" : ""
              } ${plan.featured ? "bg-card" : ""}`}
            >
              {/* Featured indicator */}
              {plan.featured && (
                <div
                  className="absolute top-0 left-0 right-0 h-px bg-primary"
                  style={{ background: "linear-gradient(90deg, transparent, hsl(var(--primary)), transparent)" }}
                />
              )}

              {/* Header */}
              <div className="mb-8">
                <div className="flex items-start justify-between mb-4">
                  <span
                    className="text-[10px] tracking-[0.3em] uppercase text-muted-foreground"
                    style={{ fontFamily: "'DM Mono', monospace" }}
                  >
                    {plan.name}
                  </span>
                  <span
                    className={`text-[9px] tracking-[0.2em] uppercase px-2 py-0.5 border ${
                      plan.featured
                        ? "border-primary/40 text-primary bg-primary/5"
                        : "border-border text-muted-foreground"
                    }`}
                    style={{ fontFamily: "'DM Mono', monospace" }}
                  >
                    {plan.tag}
                  </span>
                </div>

                <div className="flex items-baseline gap-1 mb-2">
                  <span
                    className={`font-bold leading-none ${plan.featured ? "text-primary" : "text-foreground"}`}
                    style={{
                      fontFamily: "'DM Mono', monospace",
                      fontSize: "clamp(2.5rem, 4vw, 3.5rem)",
                    }}
                  >
                    {plan.price}
                  </span>
                  {plan.period && (
                    <span
                      className="text-xs text-muted-foreground"
                      style={{ fontFamily: "'DM Mono', monospace" }}
                    >
                      {plan.period}
                    </span>
                  )}
                </div>
                <p
                  className="text-xs text-muted-foreground"
                  style={{ fontFamily: "'DM Mono', monospace" }}
                >
                  {plan.tagline}
                </p>
              </div>

              {/* CTA */}
              <a
                href={plan.href}
                className={`block text-center py-3 mb-8 text-[11px] tracking-[0.2em] uppercase transition-opacity hover:opacity-80 ${
                  plan.featured
                    ? "bg-primary text-primary-foreground"
                    : "border border-border text-muted-foreground hover:text-foreground hover:border-muted-foreground"
                }`}
                style={{ fontFamily: "'DM Mono', monospace" }}
              >
                {plan.cta} →
              </a>

              {/* Features */}
              <ul className="flex flex-col gap-3 flex-1">
                {plan.features.map((f) => (
                  <li
                    key={f}
                    className="flex items-start gap-3 text-xs text-foreground"
                    style={{ fontFamily: "'DM Mono', monospace" }}
                  >
                    <span className="text-primary mt-0.5 flex-shrink-0">◆</span>
                    {f}
                  </li>
                ))}
                {plan.missing.map((f) => (
                  <li
                    key={f}
                    className="flex items-start gap-3 text-xs text-muted-foreground/30 line-through"
                    style={{ fontFamily: "'DM Mono', monospace" }}
                  >
                    <span className="mt-0.5 flex-shrink-0">◇</span>
                    {f}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <p
          className="text-center text-[10px] tracking-[0.2em] uppercase text-muted-foreground/40 mt-6"
          style={{ fontFamily: "'DM Mono', monospace" }}
        >
          All prices in USD · Billed monthly · Cancel anytime
        </p>
      </section>

      {/* ── FAQ ────────────────────────────────────────────────────── */}
      <section className="border-t border-border py-20 md:py-28">
        <div className="container mx-auto px-6 sm:px-10">
          <div
            className="flex items-end justify-between mb-2 border-b border-border pb-4"
            style={{ fontFamily: "'DM Mono', monospace" }}
          >
            <span className="text-[10px] tracking-[0.3em] uppercase text-muted-foreground">
              FAQ
            </span>
            <span className="text-[10px] tracking-[0.3em] uppercase text-primary">
              Common questions
            </span>
          </div>

          <div className="mt-10 max-w-3xl">
            {FAQ.map((item, i) => (
              <div key={i} className="border-b border-border py-8">
                <h3
                  className="text-lg font-bold text-foreground mb-3 tracking-tight"
                  style={{ fontFamily: "'Instrument Serif', Georgia, serif", fontStyle: "italic" }}
                >
                  {item.q}
                </h3>
                <p
                  className="text-sm text-muted-foreground leading-relaxed"
                  style={{ fontFamily: "'DM Mono', monospace" }}
                >
                  {item.a}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
