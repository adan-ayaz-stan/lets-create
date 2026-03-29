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
import { useIDEStore } from "@/store/useIDEStore"
import { UIMessage } from "@ai-sdk/react"
import { ArrowLeft02Icon, SourceCodeIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { motion } from "motion/react"
import Link from "next/link"

interface GenerationNewProps {
  projectId: string
  sessionId: string
  initialMessages: UIMessage[]
  initialFiles: Record<string, string>
  model?: string
  autoSubmit?: boolean
}

export default function GenerationNew({
  projectId,
  sessionId,
  initialFiles,
  initialMessages,
  model,
  autoSubmit,
}: GenerationNewProps) {
  const [activeLeftTab, setActiveLeftTab] = useState("chat")

  const activeWorkspaceTab = useIDEStore((state) => state.activeWorkspaceTab)
  const setActiveWorkspaceTab = useIDEStore(
    (state) => state.setActiveWorkspaceTab
  )
  const bootContainer = useIDEStore((state) => state.bootContainer)
  const loadProject = useIDEStore((state) => state.loadProject)

  useEffect(() => {
    const initIDE = async () => {
      await bootContainer()
      await loadProject(projectId, initialFiles)
    }
    initIDE()
  }, [projectId, initialFiles, bootContainer, loadProject])

  return (
    <div
      className="flex h-screen w-screen flex-col overflow-hidden text-foreground"
      style={{ background: "#020c1e" }}
    >
      {/* ── Revamped Header ── */}
      <motion.header
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: "easeOut" }}
        className="relative z-20 flex h-13 shrink-0 items-center justify-between px-4"
        style={{
          height: "52px",
          background:
            "linear-gradient(90deg, rgba(2,12,30,0.95) 0%, rgba(4,18,44,0.95) 50%, rgba(2,12,30,0.95) 100%)",
          borderBottom: "1px solid rgba(59, 130, 246, 0.18)",
          backdropFilter: "blur(16px)",
          boxShadow:
            "0 1px 0 0 rgba(59, 130, 246, 0.08), 0 4px 24px 0 rgba(0,0,0,0.4)",
        }}
      >
        {/* Left: Home button + logo */}
        <div className="flex items-center gap-3">
          {/* Back to Home */}
          <Link href="/" className="group flex items-center">
            <motion.div
              className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors"
              style={{
                border: "1px solid rgba(59, 130, 246, 0.2)",
                background: "rgba(29, 78, 216, 0.08)",
                color: "#93c5fd",
              }}
              whileHover={{
                background: "rgba(29, 78, 216, 0.2)",
                borderColor: "rgba(59, 130, 246, 0.45)",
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
          <div
            className="h-4 w-px"
            style={{ background: "rgba(59, 130, 246, 0.2)" }}
          />

          {/* Brand mark */}
          <div className="flex items-center gap-2">
            <motion.div
              className="flex h-7 w-7 items-center justify-center rounded-md"
              style={{
                background: "linear-gradient(135deg, #1d4ed8 0%, #0ea5e9 100%)",
                boxShadow: "0 0 12px rgba(59, 130, 246, 0.35)",
              }}
              whileHover={{ scale: 1.08, rotate: 4 }}
              transition={{ type: "spring", stiffness: 400 }}
            >
              <HugeiconsIcon
                icon={SourceCodeIcon}
                size={14}
                className="text-white"
              />
            </motion.div>
            <span
              className="text-sm font-semibold"
              style={{
                background: "linear-gradient(90deg, #e2e8f0, #93c5fd)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
              }}
            >
              IDE
            </span>
          </div>
        </div>

        {/* Center: Status / project indicator */}
        <div className="absolute left-1/2 flex -translate-x-1/2 items-center gap-2">
          <motion.div
            className="h-1.5 w-1.5 rounded-full bg-emerald-400"
            animate={{ opacity: [1, 0.3, 1], scale: [1, 1.3, 1] }}
            transition={{ duration: 2.2, repeat: Infinity }}
          />
          <span
            className="hidden text-xs font-medium sm:block"
            style={{ color: "#475569" }}
          >
            Session active
          </span>
          <span
            className="hidden max-w-45 truncate rounded-md px-2 py-0.5 text-xs sm:block"
            style={{
              background: "rgba(29, 78, 216, 0.12)",
              border: "1px solid rgba(59, 130, 246, 0.18)",
              color: "#64748b",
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
              background: "rgba(14, 165, 233, 0.08)",
              border: "1px solid rgba(14, 165, 233, 0.2)",
            }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.4 }}
          >
            <div
              className="h-1.5 w-1.5 rounded-full"
              style={{
                background: "linear-gradient(135deg, #3b82f6, #0ea5e9)",
              }}
            />
            <span className="text-xs font-medium" style={{ color: "#7dd3fc" }}>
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
                background: "rgba(4, 18, 44, 0.6)",
                borderColor: "rgba(59, 130, 246, 0.12)",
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
                      background: "rgba(4, 18, 44, 0.5)",
                      borderColor: "rgba(59, 130, 246, 0.12)",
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
