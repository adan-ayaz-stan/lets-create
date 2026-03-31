// app/layout.tsx
import type { Metadata } from "next";
import { Figtree, Instrument_Serif, JetBrains_Mono } from "next/font/google";

import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

const appUrl = process.env.NEXT_PUBLIC_APP_URL
const metadataBase = appUrl ? new URL(appUrl) : undefined

export const metadata: Metadata = {
  title: {
    default: "Let\u2019s Create",
    template: "%s | Let\u2019s Create",
  },
  description:
    "Create and iterate on web projects faster with AI-assisted generation and project management.",
  applicationName: "Let\u2019s Create",
  metadataBase,
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: "Let\u2019s Create",
    description:
      "Create and iterate on web projects faster with AI-assisted generation and project management.",
    type: "website",
    siteName: "Let\u2019s Create",
  },
  twitter: {
    card: "summary_large_image",
    title: "Let\u2019s Create",
    description:
      "Create and iterate on web projects faster with AI-assisted generation and project management.",
  },
}
const fontSans = Figtree({
  subsets: ["latin"],
  variable: "--font-sans",
});

const fontSerif = Instrument_Serif({
  subsets: ["latin"],
  variable: "--font-serif",
  weight: "400"
});

const fontMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
});

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
      <html
        lang="en"
        suppressHydrationWarning
      >
        <body className={`${fontSans.variable} ${fontSerif.variable} ${fontMono.variable} antialiased`}>
        <ThemeProvider attribute="class" defaultTheme="dark">
            <TooltipProvider>
              {children}
              <Toaster />
            </TooltipProvider>
          </ThemeProvider>
        </body>
      </html>
  )
}
