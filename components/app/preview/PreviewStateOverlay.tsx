// components/app/preview/PreviewStateOverlay.tsx
import { AnimatePresence, motion } from "motion/react"
import BootingAnimation from "./BootingAnimation"
import GeneratingAnimation from "./GeneratingAnimation"

export type PreviewOverlayMode =
  | "booting"
  | "restarting"
  | "generating"
  | "error"
  | null

interface PreviewStateOverlayProps {
  mode: PreviewOverlayMode
  hasPreview: boolean
}

export default function PreviewStateOverlay({
  mode,
  hasPreview,
}: PreviewStateOverlayProps) {
  const isActive = mode !== null

  return (
    <AnimatePresence>
      {isActive && (
        <motion.div
          key={mode}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.28, ease: "easeOut" }}
          className="absolute inset-0 z-10 flex flex-col items-center justify-center"
          style={{
            background: hasPreview
              ? "color-mix(in oklch, var(--background) 72%, transparent)"
              : "hsl(var(--background))",
            backdropFilter: hasPreview ? "blur(12px)" : undefined,
          }}
        >
          <div
            className="pointer-events-none absolute h-48 w-48 rounded-full blur-3xl"
            style={{ background: "hsl(var(--primary) / 0.16)" }}
          />

          {mode === "booting" && <BootingAnimation />}
          {mode === "restarting" && (
            <div className="flex flex-col items-center gap-3 text-center">
              <BootingAnimation />
              <p
                className="text-xs"
                style={{
                  color: "hsl(var(--foreground))",
                  fontFamily: "'DM Mono', monospace",
                }}
              >
                Restarting dev server to refresh preview...
              </p>
            </div>
          )}
          {mode === "generating" && <GeneratingAnimation />}

          {mode === "error" && (
            <div
              className="flex flex-col items-center gap-3 rounded-xl px-6 py-5 text-center"
              style={{
                background: "hsl(var(--destructive) / 0.08)",
                border: "1px solid hsl(var(--destructive) / 0.24)",
              }}
            >
              <div
                className="flex h-10 w-10 items-center justify-center rounded-xl"
                style={{
                  background: "hsl(var(--destructive) / 0.12)",
                  border: "1px solid hsl(var(--destructive) / 0.3)",
                }}
              >
                <span className="text-lg">⚠</span>
              </div>
              <div>
                <p
                  className="text-sm font-semibold"
                  style={{ color: "hsl(var(--destructive))" }}
                >
                  Boot Failed
                </p>
                <p
                  className="mt-0.5 text-xs"
                  style={{
                    color: "hsl(var(--muted-foreground))",
                    fontFamily: "'DM Mono', monospace",
                  }}
                >
                  Failed to start WebContainer. Check console.
                </p>
              </div>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  )
}
