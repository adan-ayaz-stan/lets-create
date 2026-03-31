// components/app/generation/PreviewWindow.tsx
import { useIDEStore } from "@/store/useIDEStore"
import { AnimatePresence, motion } from "motion/react"
import PreviewStateOverlay, {
  type PreviewOverlayMode,
} from "../preview/PreviewStateOverlay"

export default function PreviewWindow() {
  const previewUrl = useIDEStore((state) => state.previewUrl)
  const previewRefreshVersion = useIDEStore(
    (state) => state.previewRefreshVersion
  )
  const bootStatus = useIDEStore((state) => state.bootStatus)
  const isDevServerRestarting = useIDEStore(
    (state) => state.isDevServerRestarting
  )
  const isGenerating = useIDEStore((state) => state.isAIGenerating)

  const showBooting = bootStatus === "booting"
  const showGenerating = (bootStatus === "ready" && !previewUrl) || isGenerating
  const showError = bootStatus === "error"
  const overlayMode: PreviewOverlayMode = showError
    ? "error"
    : isDevServerRestarting
      ? "restarting"
      : showBooting
        ? "booting"
        : showGenerating
          ? "generating"
          : null
  const isOverlayActive = overlayMode !== null
  const shouldShowPreview = Boolean(previewUrl)

  const statusDotColor =
    overlayMode === "error"
      ? "hsl(var(--destructive))"
      : overlayMode === "generating"
        ? "hsl(var(--primary))"
        : overlayMode === "booting"
          ? "hsl(var(--primary) / 0.75)"
          : previewUrl
            ? "hsl(142 70% 45%)"
            : "hsl(var(--muted-foreground) / 0.55)"

  const statusText = isDevServerRestarting
    ? "Restarting dev server..."
    : overlayMode === "generating"
      ? "AI generating changes..."
      : overlayMode === "booting"
        ? "Booting environment..."
        : overlayMode === "error"
          ? "Preview unavailable"
          : previewUrl || "Waiting for dev server..."

  const statusTextColor =
    overlayMode === "error"
      ? "hsl(var(--destructive))"
      : overlayMode === "generating"
        ? "hsl(var(--foreground))"
        : overlayMode === "booting"
          ? "hsl(var(--foreground))"
          : previewUrl
            ? "hsl(var(--muted-foreground))"
            : "hsl(var(--muted-foreground))"

  return (
    <div
      className="flex h-full w-full flex-col"
      style={{ background: "hsl(var(--background))" }}
    >
      {/* Browser chrome bar */}
      <div
        className="flex items-center gap-3 px-3 py-2"
        style={{
          background: "hsl(var(--muted) / 0.5)",
          borderBottom: "1px solid hsl(var(--border))",
        }}
      >
        {/* Traffic lights */}
        <div className="flex items-center gap-1.5">
          <div
            className="h-2.5 w-2.5 rounded-full"
            style={{ background: "hsl(var(--destructive))", opacity: 0.7 }}
          />
          <div
            className="h-2.5 w-2.5 rounded-full"
            style={{ background: "hsl(var(--primary) / 0.8)", opacity: 0.7 }}
          />
          <div
            className="h-2.5 w-2.5 rounded-full"
            style={{ background: "hsl(142 70% 45%)", opacity: 0.7 }}
          />
        </div>

        {/* URL bar */}
        <div
          className="flex flex-1 items-center gap-2 rounded-md px-3 py-1"
          style={{
            background: "hsl(var(--background))",
            border: "1px solid hsl(var(--border))",
          }}
        >
          {/* Status dot */}
          <motion.div
            className="h-1.5 w-1.5 shrink-0 rounded-full"
            style={{ background: statusDotColor }}
            animate={
              isOverlayActive ? { opacity: [1, 0.4, 1] } : { opacity: 1 }
            }
            transition={{ duration: 2, repeat: Infinity }}
          />
          <span
            className="flex-1 truncate text-[11px]"
            style={{
              color: statusTextColor,
              fontFamily: "'DM Mono', monospace",
              letterSpacing: "0.02em",
            }}
          >
            {statusText}
          </span>
        </div>
      </div>

      {/* Content area */}
      <div
        className="relative flex-1 overflow-hidden"
        style={{ background: "hsl(var(--background))" }}
      >
        <AnimatePresence>
          {shouldShowPreview && (
            <motion.iframe
              key={`preview-${previewUrl ?? "none"}-${previewRefreshVersion}`}
              src={previewUrl ?? undefined}
              className="h-full w-full border-0"
              title="Preview"
              allow="cross-origin-isolated"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.28, ease: "easeOut" }}
            />
          )}
        </AnimatePresence>

        <PreviewStateOverlay
          mode={overlayMode}
          hasPreview={Boolean(previewUrl)}
        />
      </div>
    </div>
  )
}
