// components/GenerationNew.tsx
"use client"

import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useEffect, useState } from "react"

import ChatPanel from "@/components/app/generation/ChatPanel"
import CodeEditor from "@/components/app/generation/CodeEditor"
import FileExplorer from "@/components/app/generation/FileExplorer"
import PreviewWindow from "@/components/app/generation/PreviewWindow"
import TerminalPanel from "@/components/app/generation/TerminalPanel"
import { resolveProjectRuntimeConfig } from "@/lib/project-templates/runtime"
import { type ProjectTemplateRuntimeConfig } from "@/lib/project-templates/types"
import { useIDEStore } from "@/store/useIDEStore"
import { UIMessage } from "@ai-sdk/react"
import { ArrowLeft02Icon, SourceCodeIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { motion } from "motion/react"
import Link from "next/link"
import { useMemo } from "react"

interface GenerationNewProps {
  projectId: string
  sessionId: string
  initialMessages: UIMessage[]
  initialFiles: Record<string, string>
  model?: string
  autoSubmit?: boolean
  templateRuntimeConfig?: ProjectTemplateRuntimeConfig
}

export default function GenerationNew({
  projectId,
  sessionId,
  initialFiles,
  initialMessages,
  model,
  autoSubmit,
  templateRuntimeConfig,
}: GenerationNewProps) {
  const [activeLeftTab, setActiveLeftTab] = useState("chat")
  const runtimeConfig = useMemo(
    () => resolveProjectRuntimeConfig(initialFiles, templateRuntimeConfig),
    [initialFiles, templateRuntimeConfig]
  )

  const activeWorkspaceTab = useIDEStore((state) => state.activeWorkspaceTab)
  const setActiveWorkspaceTab = useIDEStore(
    (state) => state.setActiveWorkspaceTab
  )
  const bootContainer = useIDEStore((state) => state.bootContainer)
  const loadProject = useIDEStore((state) => state.loadProject)

  useEffect(() => {
    const initIDE = async () => {
      await bootContainer()
      await loadProject(projectId, initialFiles, runtimeConfig)
    }
    void initIDE().catch((error) => {
      console.error("Failed to initialize IDE", error)
      useIDEStore.setState({ bootStatus: "error" })
    })

    return () => {
      // Force fresh load next time this project (or any project) mounts
      useIDEStore.setState({ activeProjectId: null })
    }
  }, []) // NOTE: empty deps — only run once per mount

  return (
    <div
      className="flex h-screen w-screen flex-col overflow-hidden text-foreground"
      style={{ background: "var(--background)" }}
    >
      {/* ── Revamped Header ── */}
      <motion.header
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: "easeOut" }}
        className="relative z-20 flex h-13 shrink-0 items-center justify-between px-4"
        style={{
          height: "52px",
          background: "color-mix(in oklch, var(--background) 92%, transparent)",
          borderBottom: "1px solid var(--border)",
          backdropFilter: "blur(16px)",
          boxShadow:
            "0 8px 20px color-mix(in oklch, var(--foreground) 4%, transparent)",
        }}
      >
        {/* Left: Home button + logo */}
        <div className="flex items-center gap-3">
          {/* Back to Home */}
          <Link href="/" className="group flex items-center">
            <motion.div
              className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors"
              style={{
                border: "1px solid var(--border)",
                background: "var(--muted)",
                color: "var(--foreground)",
              }}
              whileHover={{
                background: "var(--accent)",
                borderColor:
                  "color-mix(in oklch, var(--primary) 45%, transparent)",
                x: -2,
              }}
              whileTap={{ scale: 0.96 }}
              transition={{ duration: 0.15 }}
            >
              <HugeiconsIcon
                icon={ArrowLeft02Icon}
                size={13}
                className="transition-transform group-hover:-translate-x-0.5"
              />
              Home
            </motion.div>
          </Link>

          {/* Divider */}
          <div className="h-4 w-px" style={{ background: "var(--border)" }} />

          {/* Brand mark */}
          <div className="flex items-center gap-2">
            <motion.div
              className="flex h-7 w-7 items-center justify-center rounded-md"
              style={{
                background: "var(--muted)",
                border: "1px solid var(--border)",
              }}
              whileHover={{ scale: 1.08, rotate: 4 }}
              transition={{ type: "spring", stiffness: 400 }}
            >
              <HugeiconsIcon
                icon={SourceCodeIcon}
                size={14}
                className="text-primary"
              />
            </motion.div>
            <span
              className="text-sm font-semibold"
              style={{
                color: "var(--foreground)",
              }}
            >
              IDE
            </span>
          </div>
        </div>

        {/* Center: Status / project indicator */}
        <div className="absolute left-1/2 flex -translate-x-1/2 items-center gap-2">
          <motion.div
            className="h-1.5 w-1.5 rounded-full bg-primary/70"
            animate={{ opacity: [1, 0.3, 1], scale: [1, 1.3, 1] }}
            transition={{ duration: 2.2, repeat: Infinity }}
          />
          <span
            className="hidden text-xs font-medium sm:block"
            style={{ color: "var(--muted-foreground)" }}
          >
            Session active
          </span>
          <span
            className="hidden max-w-45 truncate rounded-md px-2 py-0.5 text-xs sm:block"
            style={{
              background: "var(--muted)",
              border: "1px solid var(--border)",
              color: "var(--muted-foreground)",
              fontFamily: "monospace",
            }}
          >
            {projectId}
          </span>
        </div>

        {/* Right: Model badge */}
        {model && (
          <motion.div
            className="hidden items-center gap-2 rounded-lg px-3 py-1.5 sm:flex"
            style={{
              background: "var(--muted)",
              border: "1px solid var(--border)",
            }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.4 }}
          >
            <div
              className="h-1.5 w-1.5 rounded-full"
              style={{
                background: "var(--primary)",
              }}
            />
            <span
              className="text-xs font-medium"
              style={{ color: "var(--foreground)" }}
            >
              {model}
            </span>
          </motion.div>
        )}
      </motion.header>

      {/* ── Main IDE Layout ── */}
      <ResizablePanelGroup orientation="horizontal" className="flex-1">
        {/* LEFT SIDEBAR */}
        <ResizablePanel defaultSize={"20%"} minSize={"15%"} maxSize={"30%"}>
          <Tabs
            value={activeLeftTab}
            onValueChange={setActiveLeftTab}
            className="flex h-full flex-col"
          >
            <div
              className="border-b px-4 py-2"
              style={{
                background:
                  "color-mix(in oklch, var(--muted) 50%, transparent)",
                borderColor: "var(--border)",
              }}
            >
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="chat">Chat</TabsTrigger>
                <TabsTrigger value="explorer">Files</TabsTrigger>
              </TabsList>
            </div>

            <div className="relative flex-1 overflow-hidden">
              <div
                className={`absolute inset-0 transition-opacity duration-200 ${
                  activeLeftTab === "chat"
                    ? "pointer-events-auto z-10 opacity-100"
                    : "pointer-events-none z-0 opacity-0"
                }`}
              >
                <ChatPanel
                  projectId={projectId}
                  sessionId={sessionId}
                  initialMessages={initialMessages}
                  model={model}
                  autoSubmit={autoSubmit}
                />
              </div>

              <div
                className={`absolute inset-0 bg-background transition-opacity duration-200 ${
                  activeLeftTab === "explorer"
                    ? "pointer-events-auto z-10 opacity-100"
                    : "pointer-events-none z-0 opacity-0"
                }`}
              >
                <FileExplorer />
              </div>
            </div>
          </Tabs>
        </ResizablePanel>

        <ResizableHandle withHandle />

        {/* RIGHT WORKSPACE */}
        <ResizablePanel defaultSize={"80%"}>
          <ResizablePanelGroup orientation="vertical">
            {/* TOP: Code & Preview */}
            <ResizablePanel defaultSize={"70%"} minSize={"30%"}>
              <div className="flex h-full flex-col">
                <Tabs
                  value={activeWorkspaceTab}
                  onValueChange={(v) =>
                    setActiveWorkspaceTab(v as "code" | "preview")
                  }
                  className="flex h-full flex-col"
                >
                  <div
                    className="flex h-10 items-center border-b px-2"
                    style={{
                      background:
                        "color-mix(in oklch, var(--muted) 45%, transparent)",
                      borderColor: "var(--border)",
                    }}
                  >
                    <TabsList className="h-8">
                      <TabsTrigger value="code" className="text-xs">
                        Code Editor
                      </TabsTrigger>
                      <TabsTrigger value="preview" className="text-xs">
                        Live Preview
                      </TabsTrigger>
                    </TabsList>
                  </div>

                  <div className="flex-1 overflow-hidden">
                    <TabsContent value="code" className="m-0 h-full">
                      <CodeEditor />
                    </TabsContent>
                    <TabsContent value="preview" className="m-0 h-full">
                      <PreviewWindow />
                    </TabsContent>
                  </div>
                </Tabs>
              </div>
            </ResizablePanel>

            <ResizableHandle withHandle />

            {/* BOTTOM: Terminal */}
            <ResizablePanel defaultSize={"10%"} minSize={"5%"} maxSize={"35%"}>
              <TerminalPanel />
            </ResizablePanel>
          </ResizablePanelGroup>
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  )
}
