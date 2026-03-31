// components/tool-fallback.tsx
"use client"

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import { cn } from "@/lib/utils"
import {
  useScrollLock,
  type ToolCallMessagePartComponent,
  type ToolCallMessagePartStatus,
} from "@assistant-ui/react"
import {
  Alert02Icon,
  ArrowDown01Icon,
  Cancel01Icon,
  Loading03Icon,
  Tick02Icon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { memo, useCallback, useRef, useState } from "react"

const ANIMATION_DURATION = 200

export type ToolFallbackRootProps = Omit<
  React.ComponentProps<typeof Collapsible>,
  "open" | "onOpenChange"
> & {
  open?: boolean
  onOpenChange?: (open: boolean) => void
  defaultOpen?: boolean
}

function ToolFallbackRoot({
  className,
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
  defaultOpen = false,
  children,
  ...props
}: ToolFallbackRootProps) {
  const collapsibleRef = useRef<HTMLDivElement>(null)
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen)
  const lockScroll = useScrollLock(collapsibleRef, ANIMATION_DURATION)

  const isControlled = controlledOpen !== undefined
  const isOpen = isControlled ? controlledOpen : uncontrolledOpen

  const handleOpenChange = useCallback(
    (open: boolean) => {
      if (!open) {
        lockScroll()
      }
      if (!isControlled) {
        setUncontrolledOpen(open)
      }
      controlledOnOpenChange?.(open)
    },
    [lockScroll, isControlled, controlledOnOpenChange]
  )

  return (
    <Collapsible
      ref={collapsibleRef}
      data-slot="tool-fallback-root"
      open={isOpen}
      onOpenChange={handleOpenChange}
      className={cn(
        "aui-tool-fallback-root group/tool-fallback-root w-full rounded-lg border py-3",
        className
      )}
      style={
        {
          "--animation-duration": `${ANIMATION_DURATION}ms`,
        } as React.CSSProperties
      }
      {...props}
    >
      {children}
    </Collapsible>
  )
}

type ToolStatus = ToolCallMessagePartStatus["type"]

const statusIconMap: Record<ToolStatus, typeof Loading03Icon> = {
  running: Loading03Icon,
  complete: Tick02Icon,
  incomplete: Cancel01Icon,
  "requires-action": Alert02Icon,
}

function parseArgs(argsText?: string) {
  if (!argsText) return undefined
  try {
    return JSON.parse(argsText) as Record<string, unknown>
  } catch {
    return undefined
  }
}

type AutonomousResultView = {
  success?: boolean
  changedFiles?: string[]
  deletedFiles?: string[]
  progressLog?: string[]
  summary?: string
  fixAttempts?: number
  durationMs?: number
  buildResult?: {
    success?: boolean
    attempt?: number
    errors?: Array<{ file?: string; line?: number; message?: string }>
  } | null
}

function asAutonomousResult(result: unknown): AutonomousResultView | null {
  if (!result || typeof result !== "object") return null
  return result as AutonomousResultView
}

function formatDuration(durationMs?: number): string | null {
  if (!durationMs || !Number.isFinite(durationMs)) return null
  const totalSeconds = Math.max(1, Math.round(durationMs / 1000))
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  if (minutes <= 0) return `${seconds}s`
  return `${minutes}m ${seconds}s`
}

function formatToolActivity(toolName: string, argsText?: string) {
  const data = parseArgs(argsText)
  const path = typeof data?.path === "string" ? data.path : undefined
  const command = typeof data?.command === "string" ? data.command : undefined
  const keyword = typeof data?.keyword === "string" ? data.keyword : undefined

  switch (toolName) {
    case "createFile":
      return path ? `Creating ${path}` : "Creating a file"
    case "patchFile":
      return path ? `Updating ${path}` : "Updating a file"
    case "readFile":
      return path ? `Reading ${path}` : "Reading a file"
    case "listDirectory":
      return path ? `Listing files in ${path}` : "Listing files"
    case "searchWorkspace":
      return keyword ? `Searching for \"${keyword}\"` : "Searching workspace"
    case "runCommand":
      return command ? `Running: ${command}` : "Running a command"
    case "restartDevServer":
      return "Restarting preview server"
    case "runAutonomousWorkflow":
      return "Planning and applying changes"
    default:
      return `Working with ${toolName}`
  }
}

function ToolFallbackTrigger({
  toolName,
  argsText,
  status,
  className,
  ...props
}: React.ComponentProps<typeof CollapsibleTrigger> & {
  toolName: string
  argsText?: string
  status?: ToolCallMessagePartStatus
}) {
  const statusType = status?.type ?? "complete"
  const isRunning = statusType === "running"
  const isCancelled =
    status?.type === "incomplete" && status.reason === "cancelled"

  const icon = statusIconMap[statusType]
  const label = formatToolActivity(toolName, argsText)
  const prefix = isCancelled
    ? "Cancelled"
    : statusType === "running"
      ? "Running"
      : "Done"

  return (
    <CollapsibleTrigger
      data-slot="tool-fallback-trigger"
      className={cn(
        "aui-tool-fallback-trigger group/trigger flex w-full items-center gap-2 px-4 text-sm transition-colors",
        className
      )}
      {...props}
    >
      <HugeiconsIcon
        icon={icon}
        size={16}
        data-slot="tool-fallback-trigger-icon"
        className={cn(
          "aui-tool-fallback-trigger-icon shrink-0",
          isCancelled && "text-muted-foreground",
          isRunning && "animate-spin"
        )}
      />
      <span
        data-slot="tool-fallback-trigger-label"
        className={cn(
          "aui-tool-fallback-trigger-label-wrapper relative inline-block grow text-left leading-none",
          isCancelled && "text-muted-foreground line-through"
        )}
      >
        <span>
          {prefix}: <b>{label}</b>
        </span>
        {isRunning && (
          <span
            aria-hidden
            data-slot="tool-fallback-trigger-shimmer"
            className="aui-tool-fallback-trigger-shimmer shimmer pointer-events-none absolute inset-0 motion-reduce:animate-none"
          >
            {prefix}: <b>{label}</b>
          </span>
        )}
      </span>
      <HugeiconsIcon
        icon={ArrowDown01Icon}
        size={16}
        data-slot="tool-fallback-trigger-chevron"
        className={cn(
          "aui-tool-fallback-trigger-chevron shrink-0",
          "transition-transform duration-(--animation-duration) ease-out",
          "group-data-[state=closed]/trigger:-rotate-90",
          "group-data-[state=open]/trigger:rotate-0"
        )}
      />
    </CollapsibleTrigger>
  )
}

function ToolFallbackContent({
  className,
  children,
  ...props
}: React.ComponentProps<typeof CollapsibleContent>) {
  return (
    <CollapsibleContent
      data-slot="tool-fallback-content"
      className={cn(
        "aui-tool-fallback-content relative overflow-hidden text-sm outline-none",
        "group/collapsible-content ease-out",
        "data-[state=closed]:animate-collapsible-up",
        "data-[state=open]:animate-collapsible-down",
        "data-[state=closed]:fill-mode-forwards",
        "data-[state=closed]:pointer-events-none",
        "data-[state=open]:duration-(--animation-duration)",
        "data-[state=closed]:duration-(--animation-duration)",
        className
      )}
      {...props}
    >
      <div className="mt-3 flex flex-col gap-2 border-t pt-2">{children}</div>
    </CollapsibleContent>
  )
}

function ToolFallbackArgs({
  argsText,
  toolName,
  className,
  ...props
}: React.ComponentProps<"div"> & {
  argsText?: string
  toolName?: string
}) {
  if (!argsText) return null
  if (toolName === "runAutonomousWorkflow") return null

  return (
    <div
      data-slot="tool-fallback-args"
      className={cn("aui-tool-fallback-args px-4", className)}
      {...props}
    >
      <pre className="aui-tool-fallback-args-value whitespace-pre-wrap">
        {argsText}
      </pre>
    </div>
  )
}

function ToolFallbackAutonomousResult({
  result,
  className,
  ...props
}: React.ComponentProps<"div"> & {
  result?: unknown
}) {
  const data = asAutonomousResult(result)
  if (!data) return null

  const progress = Array.isArray(data.progressLog) ? data.progressLog : []
  const changedFiles = Array.isArray(data.changedFiles) ? data.changedFiles : []
  const deletedFiles = Array.isArray(data.deletedFiles) ? data.deletedFiles : []
  const buildErrors = Array.isArray(data.buildResult?.errors)
    ? data.buildResult?.errors || []
    : []
  const duration = formatDuration(data.durationMs)

  return (
    <div
      data-slot="tool-fallback-autonomous-result"
      className={cn(
        "aui-tool-fallback-autonomous-result border-t border-dashed px-4 pt-2",
        className
      )}
      {...props}
    >
      <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        Autonomous Workflow
      </p>
      <div className="mt-2 grid gap-1 text-xs text-muted-foreground">
        <p>
          Status: {data.success ? "success" : "needs attention"}
          {duration ? ` | Duration: ${duration}` : ""}
        </p>
        <p>
          Files: {changedFiles.length} changed, {deletedFiles.length} deleted
        </p>
        <p>
          Verification: {data.buildResult?.success ? "passed" : "failed"}
          {typeof data.buildResult?.attempt === "number"
            ? ` (attempt ${data.buildResult.attempt})`
            : ""}
          {typeof data.fixAttempts === "number"
            ? ` | Fix loops: ${data.fixAttempts}`
            : ""}
        </p>
      </div>

      {changedFiles.length > 0 && (
        <div className="mt-2">
          <p className="text-xs font-semibold text-muted-foreground">
            Changed files
          </p>
          <pre className="text-xs whitespace-pre-wrap">
            {changedFiles.join("\n")}
          </pre>
        </div>
      )}

      {progress.length > 0 && (
        <div className="mt-2">
          <p className="text-xs font-semibold text-muted-foreground">
            Progress log
          </p>
          <pre className="text-xs whitespace-pre-wrap">
            {progress.join("\n")}
          </pre>
        </div>
      )}

      {buildErrors.length > 0 && (
        <div className="mt-2">
          <p className="text-xs font-semibold text-muted-foreground">
            Verification errors
          </p>
          <pre className="text-xs whitespace-pre-wrap">
            {buildErrors
              .map((error) => {
                const file = error.file || "unknown"
                const line =
                  typeof error.line === "number" ? `:${error.line}` : ""
                const message = error.message || "Unknown error"
                return `${file}${line} - ${message}`
              })
              .join("\n")}
          </pre>
        </div>
      )}

      {typeof data.summary === "string" && data.summary.trim() && (
        <div className="mt-2">
          <p className="text-xs font-semibold text-muted-foreground">Summary</p>
          <pre className="text-xs whitespace-pre-wrap">{data.summary}</pre>
        </div>
      )}
    </div>
  )
}

function ToolFallbackResult({
  result,
  className,
  ...props
}: React.ComponentProps<"div"> & {
  result?: unknown
}) {
  if (result === undefined) return null

  return (
    <div
      data-slot="tool-fallback-result"
      className={cn(
        "aui-tool-fallback-result border-t border-dashed px-4 pt-2",
        className
      )}
      {...props}
    >
      <p className="aui-tool-fallback-result-header font-semibold">Result:</p>
      <pre className="aui-tool-fallback-result-content whitespace-pre-wrap">
        {typeof result === "string" ? result : JSON.stringify(result, null, 2)}
      </pre>
    </div>
  )
}

function ToolFallbackError({
  status,
  className,
  ...props
}: React.ComponentProps<"div"> & {
  status?: ToolCallMessagePartStatus
}) {
  if (status?.type !== "incomplete") return null

  const error = status.error
  const errorText = error
    ? typeof error === "string"
      ? error
      : JSON.stringify(error)
    : null

  if (!errorText) return null

  const isCancelled = status.reason === "cancelled"
  const headerText = isCancelled ? "Cancelled reason:" : "Error:"

  return (
    <div
      data-slot="tool-fallback-error"
      className={cn("aui-tool-fallback-error px-4", className)}
      {...props}
    >
      <p className="aui-tool-fallback-error-header font-semibold text-muted-foreground">
        {headerText}
      </p>
      <p className="aui-tool-fallback-error-reason text-muted-foreground">
        {errorText}
      </p>
    </div>
  )
}

const ToolFallbackImpl: ToolCallMessagePartComponent = ({
  toolName,
  argsText,
  result,
  status,
}) => {
  const isCancelled =
    status?.type === "incomplete" && status.reason === "cancelled"

  return (
    <ToolFallbackRoot
      defaultOpen={toolName === "runAutonomousWorkflow"}
      className={cn(isCancelled && "border-muted-foreground/30 bg-muted/30")}
    >
      <ToolFallbackTrigger
        toolName={toolName}
        argsText={argsText}
        status={status}
      />
      <ToolFallbackContent>
        <ToolFallbackError status={status} />
        <ToolFallbackArgs
          argsText={argsText}
          toolName={toolName}
          className={cn(isCancelled && "opacity-60")}
        />
        {toolName === "runAutonomousWorkflow" ? (
          <ToolFallbackAutonomousResult result={result} />
        ) : null}
        {!isCancelled && toolName !== "runAutonomousWorkflow" && (
          <ToolFallbackResult result={result} />
        )}
      </ToolFallbackContent>
    </ToolFallbackRoot>
  )
}

const ToolFallback = memo(
  ToolFallbackImpl
) as unknown as ToolCallMessagePartComponent & {
  Root: typeof ToolFallbackRoot
  Trigger: typeof ToolFallbackTrigger
  Content: typeof ToolFallbackContent
  Args: typeof ToolFallbackArgs
  Result: typeof ToolFallbackResult
  Error: typeof ToolFallbackError
}

ToolFallback.displayName = "ToolFallback"
ToolFallback.Root = ToolFallbackRoot
ToolFallback.Trigger = ToolFallbackTrigger
ToolFallback.Content = ToolFallbackContent
ToolFallback.Args = ToolFallbackArgs
ToolFallback.Result = ToolFallbackResult
ToolFallback.Error = ToolFallbackError

export {
  ToolFallback,
  ToolFallbackArgs,
  ToolFallbackContent,
  ToolFallbackError,
  ToolFallbackResult,
  ToolFallbackRoot,
  ToolFallbackTrigger,
}
