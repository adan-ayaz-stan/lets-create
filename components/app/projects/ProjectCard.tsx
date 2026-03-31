// components/app/projects/ProjectCard.tsx
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Project } from "@/lib/types"
import {
  Clock01Icon,
  Delete02Icon,
  Loading03Icon,
  SourceCodeIcon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import Link from "next/link"

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime()
  const m = Math.floor(diff / 60000)
  if (m < 1) return "just now"
  if (m < 60) return `${m}m ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h ago`
  const d = Math.floor(h / 24)
  if (d < 30) return `${d}d ago`
  return new Date(dateStr).toLocaleDateString()
}

export default function ProjectCard({
  project,
  isDeleting,
  onDelete,
}: {
  project: Project
  isDeleting: boolean
  onDelete: (e: React.MouseEvent, id: string) => void
}) {
  return (
    <div
      className="group relative flex h-full flex-col overflow-hidden rounded-xl transition-all duration-200"
      style={{
        background: "rgba(4, 18, 44, 0.7)",
        border: "1px solid rgba(59, 130, 246, 0.12)",
        backdropFilter: "blur(8px)",
      }}
      onMouseEnter={(e) => {
        const el = e.currentTarget as HTMLDivElement
        el.style.border = "1px solid rgba(59, 130, 246, 0.35)"
        el.style.boxShadow =
          "0 0 24px rgba(29, 78, 216, 0.15), 0 4px 16px rgba(0,0,0,0.3)"
        el.style.background = "rgba(6, 24, 56, 0.85)"
      }}
      onMouseLeave={(e) => {
        const el = e.currentTarget as HTMLDivElement
        el.style.border = "1px solid rgba(59, 130, 246, 0.12)"
        el.style.boxShadow = "none"
        el.style.background = "rgba(4, 18, 44, 0.7)"
      }}
    >
      {/* Top shimmer line — revealed on hover via group */}
      <div
        className="absolute inset-x-0 top-0 h-px opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{
          background:
            "linear-gradient(90deg, transparent, rgba(59, 130, 246, 0.6), transparent)",
        }}
      />

      {/* Background glow spot */}
      <div
        className="pointer-events-none absolute -top-8 -right-8 h-24 w-24 rounded-full opacity-0 blur-2xl transition-opacity duration-300 group-hover:opacity-100"
        style={{ background: "rgba(29, 78, 216, 0.2)" }}
      />

      {/* Clickable link overlay */}
      <Link
        href={`/generation?project=${project.id}`}
        className="absolute inset-0 z-0 rounded-xl"
        aria-label={`Open project ${project.name}`}
      />

      {/* Delete button */}
      <div className="absolute top-2 right-2 z-10">
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              disabled={isDeleting}
              className="h-7 w-7 rounded-lg opacity-0 transition-all duration-200 group-hover:opacity-100"
              style={{
                background: "rgba(239, 68, 68, 0.06)",
                border: "1px solid rgba(239, 68, 68, 0.15)",
                color: "#f87171",
              }}
              title="Delete project"
              onMouseEnter={(e) => {
                const el = e.currentTarget as HTMLButtonElement
                el.style.background = "rgba(239, 68, 68, 0.15)"
                el.style.borderColor = "rgba(239, 68, 68, 0.4)"
              }}
              onMouseLeave={(e) => {
                const el = e.currentTarget as HTMLButtonElement
                el.style.background = "rgba(239, 68, 68, 0.06)"
                el.style.borderColor = "rgba(239, 68, 68, 0.15)"
              }}
            >
              {isDeleting ? (
                <HugeiconsIcon
                  icon={Loading03Icon}
                  size={13}
                  className="animate-spin"
                />
              ) : (
                <HugeiconsIcon icon={Delete02Icon} size={13} />
              )}
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent
            onClick={(e) => e.stopPropagation()}
            style={{
              background: "#040d24",
              border: "1px solid rgba(59, 130, 246, 0.2)",
            }}
          >
            <AlertDialogHeader>
              <AlertDialogTitle style={{ color: "#e2e8f0" }}>
                Delete project?
              </AlertDialogTitle>
              <AlertDialogDescription style={{ color: "#64748b" }}>
                This will permanently delete{" "}
                <span className="font-semibold" style={{ color: "#93c5fd" }}>
                  {project.name}
                </span>{" "}
                and all its data. This action cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel
                style={{
                  background: "rgba(29, 78, 216, 0.08)",
                  border: "1px solid rgba(59, 130, 246, 0.2)",
                  color: "#93c5fd",
                }}
              >
                Cancel
              </AlertDialogCancel>
              <AlertDialogAction
                onClick={(e) => onDelete(e, project.id)}
                style={{
                  background: "rgba(239, 68, 68, 0.15)",
                  border: "1px solid rgba(239, 68, 68, 0.3)",
                  color: "#f87171",
                }}
              >
                Delete Project
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>

      {/* Card body */}
      <div className="pointer-events-none relative z-0 flex flex-row items-start gap-3 p-4 pr-10 pb-3">
        {/* Icon */}
        <div
          className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors duration-200"
          style={{
            background: "rgba(29, 78, 216, 0.15)",
            border: "1px solid rgba(59, 130, 246, 0.2)",
          }}
        >
          <HugeiconsIcon
            icon={SourceCodeIcon}
            size={16}
            className="text-blue-400"
          />
        </div>

        {/* Title + description */}
        <div className="flex min-w-0 flex-col gap-0.5">
          <p
            className="truncate text-sm font-semibold"
            style={{ color: "#e2e8f0" }}
          >
            {project.name}
          </p>
          {project.description && (
            <p className="truncate text-xs" style={{ color: "#475569" }}>
              {project.description}
            </p>
          )}
        </div>
      </div>

      {/* Footer */}
      <div
        className="pointer-events-none relative z-0 mt-auto flex items-center justify-between px-4 pt-3 pb-4"
        style={{ borderTop: "1px solid rgba(59, 130, 246, 0.07)" }}
      >
        <div className="flex items-center gap-1.5">
          <HugeiconsIcon
            icon={Clock01Icon}
            size={11}
            className="text-blue-400/40"
          />
          <span className="text-xs" style={{ color: "#334155" }}>
            Updated {timeAgo(project.updated_at)}
          </span>
        </div>

        {/* Subtle open indicator */}
        <div
          className="rounded px-1.5 py-0.5 text-[10px] font-medium opacity-0 transition-opacity duration-200 group-hover:opacity-100"
          style={{
            background: "rgba(29, 78, 216, 0.15)",
            border: "1px solid rgba(59, 130, 246, 0.2)",
            color: "#60a5fa",
          }}
        >
          Open →
        </div>
      </div>
    </div>
  )
}
