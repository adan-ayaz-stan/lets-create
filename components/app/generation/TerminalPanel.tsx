// components/app/generation/TerminalPanel.tsx
import { useIDEStore } from "@/store/useIDEStore"
import { FitAddon } from "@xterm/addon-fit"
import { Terminal } from "@xterm/xterm"
import "@xterm/xterm/css/xterm.css"
import { useEffect, useRef } from "react"

import { Square } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"

export default function TerminalPanel() {
  const terminalRef = useRef<HTMLDivElement>(null)
  const terminalInstance = useRef<Terminal | null>(null)
  const lastOutputLength = useRef(0)

  const terminalOutput = useIDEStore((state) => state.terminalOutput)

  useEffect(() => {
    if (!terminalRef.current) return

    // Prevent double initialization in React Strict Mode
    if (terminalInstance.current) return

    const terminalNode = terminalRef.current

    const term = new Terminal({
      theme: {
        background: "#151515",
        foreground: "#d4d4d4",
        cursor: "#d4d4d4",
      },
      fontFamily: "monospace",
      fontSize: 12,
      convertEol: true,
    })

    const fitAddon = new FitAddon()
    term.loadAddon(fitAddon)

    term.open(terminalNode)
    fitAddon.fit()

    terminalInstance.current = term

    const resizeObserver = new ResizeObserver(() => {
      fitAddon.fit()
    })
    resizeObserver.observe(terminalNode)

    return () => {
      resizeObserver.disconnect()
      term.dispose()
      terminalInstance.current = null
      // Clear out the DOM so it's fresh if it remounts
      if (terminalNode) terminalNode.innerHTML = ""
    }
  }, [])

  // Sync Zustand store output to the terminal
  useEffect(() => {
    if (!terminalInstance.current) return

    if (terminalOutput === "") {
      terminalInstance.current.clear()
      lastOutputLength.current = 0
    } else if (terminalOutput.length > lastOutputLength.current) {
      const newText = terminalOutput.slice(lastOutputLength.current)
      terminalInstance.current.write(newText)
      lastOutputLength.current = terminalOutput.length
    }
  }, [terminalOutput])

  return (
    <div
      className="flex h-full flex-col text-xs text-foreground"
      style={{ background: "hsl(var(--background))" }}
    >
      <div
        className="flex items-center gap-2 border-b px-3 py-1"
        style={{
          borderColor: "hsl(var(--border))",
          background: "hsl(var(--muted) / 0.55)",
        }}
      >
        <HugeiconsIcon icon={Square} size={12} className="shrink-0" />
        <span
          className="text-[10px] uppercase"
          style={{
            color: "hsl(var(--muted-foreground))",
            fontFamily: "'DM Mono', monospace",
            letterSpacing: "0.18em",
          }}
        >
          Terminal
        </span>
      </div>

      <div className="relative flex-1 overflow-hidden p-2">
        <div ref={terminalRef} className="h-full w-full" />
      </div>
    </div>
  )
}
