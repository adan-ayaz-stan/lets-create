// app/(marketing)/blog/page.tsx
import type { Metadata } from "next"
import Link from "next/link"

export const metadata: Metadata = {
  title: "Blog",
  description: "Insights on AI-assisted development, product updates, and the future of how we build for the web.",
}

const POSTS = [
  {
    slug: "ai-code-generation-is-here",
    category: "Product",
    date: "March 28, 2026",
    readTime: "5 min read",
    title: "AI code generation isn't the future anymore — it's the baseline",
    excerpt:
      "We've crossed a threshold. The question is no longer whether AI can write production-quality code — it's how quickly you can make that power yours.",
    tag: "Featured",
  },
  {
    slug: "ownership-matters",
    category: "Philosophy",
    date: "March 20, 2026",
    readTime: "4 min read",
    title: "Why we give you the code — and why that changes everything",
    excerpt:
      "Most no-code tools trap your work inside their platform. We made an intentional bet in the opposite direction: you own every file, forever.",
    tag: null,
  },
  {
    slug: "building-v2",
    category: "Engineering",
    date: "March 10, 2026",
    readTime: "8 min read",
    title: "Rebuilding the generation engine: lessons from v1 to v2",
    excerpt:
      "What we learned from shipping the first version, why we tore out the database-backed command queue, and how SSE-based streaming made the builder feel alive.",
    tag: null,
  },
  {
    slug: "react-patterns-2026",
    category: "Tutorial",
    date: "February 28, 2026",
    readTime: "6 min read",
    title: "The React patterns our AI writes — and why they work",
    excerpt:
      "From composition patterns to data-fetching strategies, here's a look at the architectural choices baked into every project the builder generates.",
    tag: null,
  },
  {
    slug: "from-idea-to-live-in-60-seconds",
    category: "Showcase",
    date: "February 15, 2026",
    readTime: "3 min read",
    title: "From idea to live website in 60 seconds — a real walkthrough",
    excerpt:
      "We recorded an unedited session building a SaaS landing page from a single sentence prompt. Here's what happened, step by step.",
    tag: "Popular",
  },
  {
    slug: "supabase-integration",
    category: "Engineering",
    date: "February 5, 2026",
    readTime: "7 min read",
    title: "Migrating auth to Supabase: the pragmatic path",
    excerpt:
      "We moved our entire auth stack to Supabase in under a day. Here's the architecture, the gotchas, and why we'd do it again.",
    tag: null,
  },
]

const CATEGORIES = ["All", "Product", "Engineering", "Philosophy", "Tutorial", "Showcase"]

export default function BlogPage() {
  const featured = POSTS[0]
  const rest = POSTS.slice(1)

  return (
    <div className="min-h-screen bg-background text-foreground">

      {/* ── Hero ──────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden border-b border-border py-20 md:py-28">
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage: `linear-gradient(var(--border) 1px, transparent 1px), linear-gradient(90deg, var(--border) 1px, transparent 1px)`,
            backgroundSize: "80px 80px",
            opacity: 0.3,
          }}
        />
        <div className="container mx-auto px-6 sm:px-10 relative z-10">
          <div className="flex items-center gap-3 mb-8">
            <span className="inline-block w-8 h-px bg-primary" />
            <span
              className="text-[10px] tracking-[0.3em] uppercase text-primary"
              style={{ fontFamily: "'DM Mono', monospace" }}
            >
              Blog — Thinking Out Loud
            </span>
          </div>
          <h1
            className="display-serif leading-none text-foreground"
            style={{ fontSize: "clamp(3rem, 6vw, 5rem)" }}
          >
            Ideas, releases,
            <br />
            <span className="text-primary">and hard-won lessons.</span>
          </h1>
        </div>
      </section>

      {/* ── Category filter (decorative) ──────────────────────────── */}
      <div className="border-b border-border bg-card">
        <div className="container mx-auto px-6 sm:px-10">
          <div className="flex items-center gap-1 overflow-x-auto py-0 scrollbar-hide">
            {CATEGORIES.map((cat, i) => (
              <span
                key={cat}
                className={`flex-shrink-0 px-4 py-3.5 text-[10px] tracking-[0.2em] uppercase border-b-2 transition-colors ${
                  i === 0
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground cursor-pointer"
                }`}
                style={{ fontFamily: "'DM Mono', monospace" }}
              >
                {cat}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="container mx-auto px-6 sm:px-10 py-16 md:py-20">

        {/* ── Featured post ─────────────────────────────────────────── */}
        <div
          className="flex items-end justify-between mb-2 border-b border-border pb-4"
          style={{ fontFamily: "'DM Mono', monospace" }}
        >
          <span className="text-[10px] tracking-[0.3em] uppercase text-muted-foreground">Featured</span>
          <span className="text-[10px] tracking-[0.3em] uppercase text-primary">Latest post</span>
        </div>

        <Link href={`/blog/${featured.slug}`} className="group block py-10 border-b border-border">
          <div className="grid md:grid-cols-[auto_1fr] gap-8 md:gap-16 items-start">
            <div style={{ fontFamily: "'DM Mono', monospace" }}>
              <div className="text-[10px] tracking-[0.2em] uppercase text-primary mb-1">{featured.tag}</div>
              <div className="text-[10px] tracking-[0.2em] uppercase text-muted-foreground/60">{featured.category}</div>
            </div>
            <div>
              <h2
                className="text-3xl md:text-4xl font-bold text-foreground mb-4 leading-tight group-hover:text-primary transition-colors tracking-tight"
                style={{ fontFamily: "'Instrument Serif', Georgia, serif", fontStyle: "italic" }}
              >
                {featured.title}
              </h2>
              <p
                className="text-sm text-muted-foreground max-w-xl leading-relaxed mb-6"
                style={{ fontFamily: "'DM Mono', monospace" }}
              >
                {featured.excerpt}
              </p>
              <div
                className="flex items-center gap-6"
                style={{ fontFamily: "'DM Mono', monospace" }}
              >
                <span className="text-[10px] tracking-[0.2em] uppercase text-muted-foreground/50">{featured.date}</span>
                <span className="text-muted-foreground/30">·</span>
                <span className="text-[10px] tracking-[0.2em] uppercase text-muted-foreground/50">{featured.readTime}</span>
                <span className="ml-auto text-[11px] tracking-[0.15em] uppercase text-primary group-hover:underline underline-offset-4">
                  Read →
                </span>
              </div>
            </div>
          </div>
        </Link>

        {/* ── Post grid ─────────────────────────────────────────────── */}
        <div
          className="flex items-end justify-between mb-2 border-b border-border pb-4 mt-16"
          style={{ fontFamily: "'DM Mono', monospace" }}
        >
          <span className="text-[10px] tracking-[0.3em] uppercase text-muted-foreground">All articles</span>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-0">
          {rest.map((post, i) => (
            <Link
              key={post.slug}
              href={`/blog/${post.slug}`}
              className={`group block py-8 px-0 border-b border-border ${
                i % 3 !== 2 ? "lg:border-r lg:pr-8" : ""
              } ${i % 3 === 1 ? "lg:px-8" : ""} ${i % 2 !== 1 ? "md:border-r md:pr-8" : "md:pl-8"}`}
            >
              <div
                className="flex items-center justify-between mb-4"
                style={{ fontFamily: "'DM Mono', monospace" }}
              >
                <span className="text-[9px] tracking-[0.2em] uppercase text-muted-foreground/50">{post.category}</span>
                {post.tag && (
                  <span className="text-[9px] tracking-[0.2em] uppercase border border-primary/30 text-primary px-2 py-0.5">
                    {post.tag}
                  </span>
                )}
              </div>
              <h3
                className="text-xl font-bold text-foreground mb-3 leading-snug group-hover:text-primary transition-colors tracking-tight"
                style={{ fontFamily: "'Instrument Serif', Georgia, serif", fontStyle: "italic" }}
              >
                {post.title}
              </h3>
              <p
                className="text-xs text-muted-foreground leading-relaxed mb-5"
                style={{ fontFamily: "'DM Mono', monospace" }}
              >
                {post.excerpt}
              </p>
              <div
                className="flex items-center gap-4"
                style={{ fontFamily: "'DM Mono', monospace" }}
              >
                <span className="text-[9px] tracking-[0.2em] uppercase text-muted-foreground/40">{post.date}</span>
                <span className="text-muted-foreground/30">·</span>
                <span className="text-[9px] tracking-[0.2em] uppercase text-muted-foreground/40">{post.readTime}</span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  )
}
