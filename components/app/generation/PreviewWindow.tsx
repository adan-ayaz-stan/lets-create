import { useIDEStore } from "@/store/useIDEStore"
import { AnimatePresence, motion } from "motion/react"
import PreviewStateOverlay, {
  type PreviewOverlayMode,
} from "../preview/PreviewStateOverlay"

export default function PreviewWindow() {
  const previewUrl = useIDEStore((state) => state.previewUrl)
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
      ? "#ef4444"
      : overlayMode === "generating"
        ? "#38bdf8"
        : overlayMode === "booting"
          ? "#3b82f6"
          : previewUrl
            ? "#22c55e"
            : "#334155"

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
      ? "#fca5a5"
      : overlayMode === "generating"
        ? "#7dd3fc"
        : overlayMode === "booting"
          ? "#93c5fd"
          : previewUrl
            ? "#64748b"
            : "#1e3a5f"

  return (
    <div
      className="flex h-full w-full flex-col"
      style={{ background: "#020c1e" }}
    >
      {/* Browser chrome bar */}
      <div
        className="flex items-center gap-3 px-3 py-2"
        style={{
          background: "rgba(4, 18, 44, 0.8)",
          borderBottom: "1px solid rgba(59, 130, 246, 0.1)",
        }}
      >
        {/* Traffic lights */}
        <div className="flex items-center gap-1.5">
          <div
            className="h-2.5 w-2.5 rounded-full"
            style={{ background: "#ef4444", opacity: 0.7 }}
          />
          <div
            className="h-2.5 w-2.5 rounded-full"
            style={{ background: "#eab308", opacity: 0.7 }}
          />
          <div
            className="h-2.5 w-2.5 rounded-full"
            style={{ background: "#22c55e", opacity: 0.7 }}
          />
        </div>

        {/* URL bar */}
        <div
          className="flex flex-1 items-center gap-2 rounded-md px-3 py-1"
          style={{
            background: "rgba(2, 12, 30, 0.6)",
            border: "1px solid rgba(59, 130, 246, 0.12)",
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
              fontFamily: "monospace",
            }}
          >
            {statusText}
          </span>
        </div>
      </div>

      {/* Content area */}
      <div
        className="relative flex-1 overflow-hidden"
        style={{ background: "#020c1e" }}
      >
        <AnimatePresence>
          {shouldShowPreview && (
            <motion.iframe
              key="preview"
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
