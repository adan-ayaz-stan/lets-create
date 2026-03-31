// app/(marketing)/layout.tsx
import { Navbar } from "@/components/Navbar"
import { Footer } from "@/components/Footer"

export default function MarketingLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <Navbar />
      <main className="flex-1 pt-14">{children}</main>
      <Footer />
    </div>
  )
}
