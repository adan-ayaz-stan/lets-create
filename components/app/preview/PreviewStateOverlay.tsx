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
            background: hasPreview ? "rgba(2, 12, 30, 0.75)" : "#020c1e",
            backdropFilter: hasPreview ? "blur(12px)" : undefined,
          }}
        >
          <div
            className="pointer-events-none absolute h-48 w-48 rounded-full blur-3xl"
            style={{ background: "rgba(29, 78, 216, 0.12)" }}
          />

          {mode === "booting" && <BootingAnimation />}
          {mode === "restarting" && (
            <div className="flex flex-col items-center gap-3 text-center">
              <BootingAnimation />
              <p className="text-xs" style={{ color: "#93c5fd" }}>
                Restarting dev server to refresh preview...
              </p>
            </div>
          )}
          {mode === "generating" && <GeneratingAnimation />}

          {mode === "error" && (
            <div
              className="flex flex-col items-center gap-3 rounded-xl px-6 py-5 text-center"
              style={{
                background: "rgba(239, 68, 68, 0.06)",
                border: "1px solid rgba(239, 68, 68, 0.2)",
              }}
            >
              <div
                className="flex h-10 w-10 items-center justify-center rounded-xl"
                style={{
                  background: "rgba(239, 68, 68, 0.1)",
                  border: "1px solid rgba(239, 68, 68, 0.25)",
                }}
              >
                <span className="text-lg">⚠</span>
              </div>
              <div>
                <p
                  className="text-sm font-semibold"
                  style={{ color: "#fca5a5" }}
                >
                  Boot Failed
                </p>
                <p className="mt-0.5 text-xs" style={{ color: "#7f1d1d" }}>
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
