// app/(marketing)/about/page.tsx
import type { Metadata } from "next"
import Link from "next/link"

export const metadata: Metadata = {
  title: "About",
  description: "We're building the fastest path from idea to live website. Learn who we are, why we built this, and where we're going.",
}

const VALUES = [
  {
    num: "01 —",
    title: "You own the code",
    desc: "Every file we generate is yours. Not locked in our platform — yours to keep, modify, deploy, and own forever. Real code, zero strings.",
  },
  {
    num: "02 —",
    title: "AI should amplify, not replace",
    desc: "We believe AI is at its best when it handles the mechanical so you can focus on the meaningful. The ideas, the decisions, the craft — that's human.",
  },
  {
    num: "03 —",
    title: "Speed is a feature",
    desc: "The cost of experimentation should approach zero. When it does, better ideas get built. We obsess over removing every second of unnecessary friction.",
  },
  {
    num: "04 —",
    title: "Honesty before polish",
    desc: "We tell you what the AI wrote, why it made the choices it did, and when you should override it. Transparency isn't a value statement — it's a design constraint.",
  },
]

const TEAM = [
  {
    name: "Alex Chen",
    role: "Co-founder & CEO",
    bio: "Built developer tools at Vercel and Linear. Obsessed with the gap between ideas and execution.",
  },
  {
    name: "Jordan Park",
    role: "Co-founder & CTO",
    bio: "Previously led AI engineering at a stealth infrastructure startup. Believes the best UX is one you don't notice.",
  },
  {
    name: "Sam Rivera",
    role: "Head of Product",
    bio: "Shipped products at Figma and Notion. Asks 'why?' until the answer is obvious.",
  },
  {
    name: "Taylor Moore",
    role: "Lead Engineer",
    bio: "Full-stack engineer with a decade of React experience. Maintainer of two open-source libraries you've definitely used.",
  },
]

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">

      {/* ── Hero ────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden border-b border-border py-24 md:py-36">
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage: `linear-gradient(var(--border) 1px, transparent 1px), linear-gradient(90deg, var(--border) 1px, transparent 1px)`,
            backgroundSize: "80px 80px",
            opacity: 0.35,
          }}
        />
        <div
          className="absolute -top-40 -right-40 w-[600px] h-[600px] rounded-full pointer-events-none"
          style={{
            background: "radial-gradient(circle, hsl(var(--primary)) 0%, transparent 70%)",
            opacity: 0.06,
          }}
        />

        <div className="container mx-auto px-6 sm:px-10 relative z-10">
          <div className="flex items-center gap-3 mb-8">
            <span className="inline-block w-8 h-px bg-primary" />
            <span
              className="text-[10px] tracking-[0.3em] uppercase text-primary"
              style={{ fontFamily: "'DM Mono', monospace" }}
            >
              About — Who We Are
            </span>
          </div>

          <div className="grid lg:grid-cols-2 gap-12 lg:gap-20 items-end">
            <div>
              <h1
                className="display-serif leading-none text-foreground mb-6"
                style={{ fontSize: "clamp(3rem, 7vw, 6rem)" }}
              >
                We're building the fastest path from idea to
                <span className="text-primary"> live website.</span>
              </h1>
            </div>
            <div>
              <p
                className="text-sm text-muted-foreground leading-relaxed mb-6"
                style={{ fontFamily: "'DM Mono', monospace" }}
              >
                Let's Create started from a simple frustration: the gap between conceiving
                a product and having something real to show people was too long, too expensive,
                and too technical. We're collapsing that gap with AI that writes production-quality
                code — not templates, not components, real full-stack output — from a description in plain English.
              </p>
              <p
                className="text-sm text-muted-foreground leading-relaxed"
                style={{ fontFamily: "'DM Mono', monospace" }}
              >
                We're a small team. We've all built products, shipped at scale, and felt
                the friction we're trying to eliminate. We're not building this for the
                demo — we're building it to use.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── Values ──────────────────────────────────────────────── */}
      <section className="container mx-auto px-6 sm:px-10 py-20 md:py-28">
        <div
          className="flex items-end justify-between mb-2 border-b border-border pb-4"
          style={{ fontFamily: "'DM Mono', monospace" }}
        >
          <span className="text-[10px] tracking-[0.3em] uppercase text-muted-foreground">01 / Values</span>
          <span className="text-[10px] tracking-[0.3em] uppercase text-primary">What we believe</span>
        </div>

        <div className="pt-4">
          {VALUES.map((v, i) => (
            <div
              key={i}
              className="group grid grid-cols-[80px_1fr] md:grid-cols-[120px_1fr] gap-8 md:gap-16 py-8 border-b border-border"
            >
              <div
                className="pt-1 text-xs tracking-[0.2em] text-muted-foreground uppercase"
                style={{ fontFamily: "'DM Mono', monospace" }}
              >
                {v.num}
              </div>
              <div>
                <h3
                  className="text-2xl md:text-3xl font-bold text-foreground mb-2 tracking-tight leading-none group-hover:text-primary transition-colors"
                  style={{ fontFamily: "'Instrument Serif', Georgia, serif", fontStyle: "italic" }}
                >
                  {v.title}
                </h3>
                <p
                  className="text-sm text-muted-foreground max-w-xl leading-relaxed"
                  style={{ fontFamily: "'DM Mono', monospace" }}
                >
                  {v.desc}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ── Team ────────────────────────────────────────────────── */}
      <section id="team" className="border-t border-border py-20 md:py-28">
        <div className="container mx-auto px-6 sm:px-10">
          <div
            className="flex items-end justify-between mb-2 border-b border-border pb-4"
            style={{ fontFamily: "'DM Mono', monospace" }}
          >
            <span className="text-[10px] tracking-[0.3em] uppercase text-muted-foreground">02 / Team</span>
            <span className="text-[10px] tracking-[0.3em] uppercase text-primary">The people behind the product</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-0 mt-10 border border-border">
            {TEAM.map((member, i) => (
              <div
                key={member.name}
                className={`p-8 ${i < TEAM.length - 1 ? "border-b lg:border-b-0 lg:border-r border-border" : ""} ${i === 1 || i === 3 ? "md:border-r-0 lg:border-r border-border" : ""}`}
              >
                <div
                  className="w-10 h-10 border border-primary/30 flex items-center justify-center mb-6 text-primary text-sm"
                  style={{ fontFamily: "'DM Mono', monospace" }}
                >
                  {String(i + 1).padStart(2, "0")}
                </div>
                <h3
                  className="text-xl font-bold text-foreground mb-1 tracking-tight"
                  style={{ fontFamily: "'Instrument Serif', Georgia, serif", fontStyle: "italic" }}
                >
                  {member.name}
                </h3>
                <p
                  className="text-[10px] tracking-[0.2em] uppercase text-primary mb-4"
                  style={{ fontFamily: "'DM Mono', monospace" }}
                >
                  {member.role}
                </p>
                <p
                  className="text-xs text-muted-foreground leading-relaxed"
                  style={{ fontFamily: "'DM Mono', monospace" }}
                >
                  {member.bio}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Careers ─────────────────────────────────────────────── */}
      <section id="careers" className="border-t border-border py-20 md:py-28">
        <div className="container mx-auto px-6 sm:px-10">
          <div
            className="flex items-end justify-between mb-2 border-b border-border pb-4"
            style={{ fontFamily: "'DM Mono', monospace" }}
          >
            <span className="text-[10px] tracking-[0.3em] uppercase text-muted-foreground">03 / Careers</span>
          </div>
          <div className="grid md:grid-cols-2 gap-12 mt-10 items-start">
            <div>
              <h2
                className="display-serif leading-none text-foreground mb-4"
                style={{ fontSize: "clamp(2rem, 4vw, 3.5rem)" }}
              >
                We're hiring.
                <br />
                <span className="text-primary">Come build with us.</span>
              </h2>
              <p
                className="text-sm text-muted-foreground max-w-sm leading-relaxed"
                style={{ fontFamily: "'DM Mono', monospace" }}
              >
                We're a small team doing big things. If you're obsessed with developer experience,
                AI systems, or shipping things that matter, we'd love to hear from you.
              </p>
            </div>
            <div className="flex flex-col gap-4">
              {["Senior Full-Stack Engineer", "AI/ML Engineer", "Product Designer", "Developer Relations"].map((role) => (
                <div
                  key={role}
                  className="flex items-center justify-between p-5 border border-border hover:border-primary/40 transition-colors group"
                >
                  <div>
                    <p
                      className="text-sm font-medium text-foreground group-hover:text-primary transition-colors"
                      style={{ fontFamily: "'DM Mono', monospace" }}
                    >
                      {role}
                    </p>
                    <p
                      className="text-[10px] tracking-[0.15em] uppercase text-muted-foreground mt-1"
                      style={{ fontFamily: "'DM Mono', monospace" }}
                    >
                      Remote · Full-time
                    </p>
                  </div>
                  <span className="text-muted-foreground group-hover:text-primary transition-colors">→</span>
                </div>
              ))}
              <a
                href="mailto:careers@letscreate.dev"
                className="text-[11px] tracking-[0.2em] uppercase text-primary hover:opacity-70 transition-opacity mt-2"
                style={{ fontFamily: "'DM Mono', monospace" }}
              >
                Don't see a fit? Email us anyway →
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* ── Press ───────────────────────────────────────────────── */}
      <section id="press" className="border-t border-border py-16">
        <div className="container mx-auto px-6 sm:px-10">
          <div
            className="flex items-center justify-between"
            style={{ fontFamily: "'DM Mono', monospace" }}
          >
            <span className="text-[10px] tracking-[0.3em] uppercase text-muted-foreground">Press inquiries</span>
            <a
              href="mailto:press@letscreate.dev"
              className="text-[11px] tracking-[0.2em] uppercase text-primary hover:opacity-70 transition-opacity"
            >
              press@letscreate.dev →
            </a>
          </div>
        </div>
      </section>
    </div>
  )
}
