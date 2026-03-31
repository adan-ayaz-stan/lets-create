// app/(marketing)/privacy/page.tsx
import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How Let's Create collects, uses, and protects your data.",
}

const LAST_UPDATED = "March 1, 2026"
const EFFECTIVE_DATE = "March 1, 2026"

const SECTIONS = [
  {
    id: "overview",
    title: "Overview",
    content: `Let's Create ("we," "us," or "our") is committed to protecting your privacy. This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you use our platform at letscreate.dev (the "Service").

Please read this policy carefully. By using the Service, you agree to the collection and use of information in accordance with this policy. If you disagree, please discontinue use of the Service.`,
  },
  {
    id: "information-we-collect",
    title: "Information We Collect",
    content: `We collect information you provide directly to us, automatically through your use of the Service, and from third-party sources.

Account Information: When you create an account, we collect your email address, name (optional), and a hashed password (we never store plaintext passwords). If you sign in via OAuth (Google, GitHub), we receive your email address and display name from the provider.

Usage Data: We automatically collect information about your interactions with the Service — including the prompts you submit, the projects you create, and the features you use. This data is used to improve the Service and is not sold to third parties.

Technical Data: We collect standard server logs including IP addresses, browser user agents, and timestamps. This is standard practice for server operation and security.

Payment Information: If you subscribe to a paid plan, payment is processed by Paddle. We do not store your card details — Paddle handles all payment data securely under their own privacy and PCI compliance frameworks.`,
  },
  {
    id: "how-we-use",
    title: "How We Use Your Information",
    content: `We use the information we collect to:

— Provide, operate, and maintain the Service
— Process transactions and send related information
— Respond to support requests and inquiries
— Send administrative communications (service updates, security notices)
— Monitor and analyze usage patterns to improve the Service
— Detect and prevent fraud, abuse, and security incidents
— Comply with legal obligations

We do not use your prompts or generated code to train AI models without your explicit consent.`,
  },
  {
    id: "data-retention",
    title: "Data Retention",
    content: `We retain your account data for as long as your account is active. If you delete your account, we will delete your personal data within 30 days, except where we are required to retain it for legal or compliance reasons.

Generated projects are retained as long as your account is active. If you export or delete a project, we remove it from our systems.

We retain logs for security and abuse detection purposes for a maximum of 90 days.`,
  },
  {
    id: "cookies",
    title: "Cookies & Tracking",
    content: `We use cookies and similar tracking technologies to maintain your session and preferences.

Essential cookies: Required for authentication and core Service functionality. These cannot be disabled.

Analytics cookies: We use privacy-respecting analytics (no cross-site tracking, no behavioral fingerprinting). You can opt out via your browser settings.

We do not use advertising cookies or sell your data to ad networks.`,
  },
  {
    id: "sharing",
    title: "Information Sharing",
    content: `We do not sell your personal information. We share data only in these limited circumstances:

Service Providers: We share data with trusted vendors who help us operate the Service (cloud hosting, payment processing, email delivery). These vendors are contractually bound to protect your data.

Legal Requirements: We may disclose data if required by law, court order, or governmental authority.

Business Transfers: If we are acquired or merged, your data may be transferred as part of that transaction. We will notify you before this occurs.

With Your Consent: We may share data in other ways if you explicitly consent.`,
  },
  {
    id: "security",
    title: "Security",
    content: `We use industry-standard security measures including encryption in transit (TLS), encryption at rest for sensitive fields, and regular security audits.

Authentication is handled via Supabase, which provides multi-factor authentication, Row-Level Security, and SOC 2 Type II compliance.

No method of transmission over the Internet is 100% secure. While we strive to use commercially acceptable means to protect your data, we cannot guarantee absolute security.`,
  },
  {
    id: "your-rights",
    title: "Your Rights",
    content: `Depending on your location, you may have the following rights:

Access: Request a copy of the personal data we hold about you.
Rectification: Request correction of inaccurate personal data.
Erasure: Request deletion of your personal data.
Portability: Request your data in a machine-readable format.
Objection: Object to certain processing of your personal data.

To exercise any of these rights, contact us at privacy@letscreate.dev. We will respond to your request within 30 days.`,
  },
  {
    id: "children",
    title: "Children's Privacy",
    content: `The Service is not directed to individuals under the age of 16. We do not knowingly collect personal information from children under 16. If you become aware that a child has provided us with personal information, please contact us and we will take steps to delete that information.`,
  },
  {
    id: "changes",
    title: "Changes to This Policy",
    content: `We may update this Privacy Policy from time to time. We will notify you of material changes by email or by a prominent notice on the Service. The "Last Updated" date at the top of this page will be revised accordingly.

Your continued use of the Service after any changes constitutes your acceptance of the revised policy.`,
  },
  {
    id: "contact",
    title: "Contact Us",
    content: `If you have questions about this Privacy Policy or our data practices, contact us at:

privacy@letscreate.dev

Let's Create
[Address available upon request for legal correspondence]`,
  },
]

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">

      {/* ── Hero ────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden border-b border-border py-20 md:py-28">
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage: `linear-gradient(var(--border) 1px, transparent 1px), linear-gradient(90deg, var(--border) 1px, transparent 1px)`,
            backgroundSize: "80px 80px",
            opacity: 0.25,
          }}
        />
        <div className="container mx-auto px-6 sm:px-10 relative z-10">
          <div className="flex items-center gap-3 mb-8">
            <span className="inline-block w-8 h-px bg-primary" />
            <span
              className="text-[10px] tracking-[0.3em] uppercase text-primary"
              style={{ fontFamily: "'DM Mono', monospace" }}
            >
              Legal — Privacy Policy
            </span>
          </div>
          <h1
            className="display-serif leading-none text-foreground mb-6"
            style={{ fontSize: "clamp(2.5rem, 6vw, 5rem)" }}
          >
            Privacy Policy
          </h1>
          <div
            className="flex flex-wrap gap-6 text-[10px] tracking-[0.2em] uppercase text-muted-foreground/50"
            style={{ fontFamily: "'DM Mono', monospace" }}
          >
            <span>Last updated: {LAST_UPDATED}</span>
            <span>·</span>
            <span>Effective: {EFFECTIVE_DATE}</span>
          </div>
        </div>
      </section>

      {/* ── Content ─────────────────────────────────────────────── */}
      <section className="container mx-auto px-6 sm:px-10 py-16 md:py-24">
        <div className="grid md:grid-cols-[220px_1fr] gap-12 md:gap-20 items-start">

          {/* Sidebar TOC */}
          <nav className="hidden md:block sticky top-24">
            <p
              className="text-[9px] tracking-[0.3em] uppercase text-muted-foreground/50 mb-4"
              style={{ fontFamily: "'DM Mono', monospace" }}
            >
              Contents
            </p>
            <ul className="flex flex-col gap-2">
              {SECTIONS.map((s) => (
                <li key={s.id}>
                  <a
                    href={`#${s.id}`}
                    className="text-[11px] tracking-[0.05em] text-muted-foreground hover:text-foreground transition-colors"
                    style={{ fontFamily: "'DM Mono', monospace" }}
                  >
                    {s.title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          {/* Body */}
          <div className="max-w-2xl">
            {SECTIONS.map((section, i) => (
              <div key={section.id} id={section.id} className="mb-12">
                <div
                  className="flex items-center gap-4 mb-4 pb-3 border-b border-border"
                  style={{ fontFamily: "'DM Mono', monospace" }}
                >
                  <span className="text-[10px] tracking-[0.2em] uppercase text-muted-foreground/40">
                    {String(i + 1).padStart(2, "0")} —
                  </span>
                  <h2
                    className="text-lg font-bold text-foreground tracking-tight"
                    style={{ fontFamily: "'Instrument Serif', Georgia, serif", fontStyle: "italic" }}
                  >
                    {section.title}
                  </h2>
                </div>
                <div className="space-y-4">
                  {section.content.split("\n\n").map((para, j) => (
                    <p
                      key={j}
                      className="text-sm text-muted-foreground leading-relaxed whitespace-pre-line"
                      style={{ fontFamily: "'DM Mono', monospace" }}
                    >
                      {para}
                    </p>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
