// components/app/generation/CodeEditor.tsx
import { useIDEStore } from "@/store/useIDEStore"
import Editor, { useMonaco } from "@monaco-editor/react"
import { useEffect, useRef, useState } from "react"

import {
  CssFileIcon,
  DocIcon,
  FileIcon,
  HtmlFileIcon,
  Image01Icon,
  ImageIcon,
  JavaScriptIcon,
  Jsx01Icon,
  ReactIcon,
  SourceCodeIcon,
  Typescript02Icon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"

const getFileIcon = (filename: string) => {
  const ext = filename.split(".").pop()?.toLowerCase()
  switch (ext) {
    case "js":
      return JavaScriptIcon
    case "ts":
      return Typescript02Icon
    case "jsx":
      return Jsx01Icon
    case "tsx":
      return ReactIcon
    case "html":
      return HtmlFileIcon
    case "css":
      return CssFileIcon
    case "json":
      return FileIcon
    case "md":
    case "txt":
      return DocIcon
    case "png":
    case "jpg":
    case "jpeg":
      return ImageIcon
    case "svg":
      return Image01Icon
    default:
      return SourceCodeIcon
  }
}

function getLanguageFromPath(filePath: string): string {
  const ext = filePath.split(".").pop()?.toLowerCase()
  switch (ext) {
    case "ts":
    case "tsx":
      return "typescript"
    case "js":
    case "jsx":
    case "mjs":
    case "cjs":
      return "javascript"
    case "json":
      return "json"
    case "html":
    case "htm":
      return "html"
    case "css":
      return "css"
    case "md":
      return "markdown"
    default:
      return "typescript"
  }
}

// Map file extension to a tint color for the active tab indicator
function getFileAccentColor(filename: string): string {
  const ext = filename.split(".").pop()?.toLowerCase()
  switch (ext) {
    case "ts":
    case "tsx":
      return "hsl(var(--primary))"
    case "js":
    case "jsx":
      return "hsl(var(--chart-2))"
    case "css":
      return "hsl(var(--chart-4))"
    case "html":
      return "hsl(var(--chart-3))"
    case "json":
      return "hsl(var(--muted-foreground))"
    default:
      return "hsl(var(--primary) / 0.75)"
  }
}

export default function CodeEditor() {
  const monaco = useMonaco()
  const vfs = useIDEStore((state) => state.vfs)
  const activeFilePath = useIDEStore((state) => state.activeFilePath)
  const createFile = useIDEStore((state) => state.createFile)

  const activeFile = activeFilePath ? vfs[activeFilePath] : null
  const [localValue, setLocalValue] = useState(activeFile?.content || "")
  const [prevPath, setPrevPath] = useState(activeFilePath)

  if (activeFilePath !== prevPath) {
    setPrevPath(activeFilePath)
    setLocalValue(activeFile?.content || "")
  }

  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  useEffect(() => {
    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current)
        if (activeFilePath && localValue !== vfs[activeFilePath]?.content) {
          createFile(activeFilePath, localValue)
        }
      }
    }
  }, [activeFilePath, localValue, createFile, vfs])

  useEffect(() => {
    if (!monaco) return

    const jsxEmit = monaco.typescript.JsxEmit
    monaco.typescript.typescriptDefaults.setCompilerOptions({
      jsx: (jsxEmit as { ReactJSX?: number }).ReactJSX ?? jsxEmit.React,
      allowNonTsExtensions: true,
      moduleResolution: monaco.typescript.ModuleResolutionKind.NodeJs,
      target: monaco.typescript.ScriptTarget.ES2020,
    })

    Object.values(vfs).forEach((node) => {
      if (node.type === "file" && typeof node.content === "string") {
        const cleanPath = node.path.replace(/^\/+/, "")
        const uri = monaco.Uri.parse(`file:///${cleanPath}`)
        const model = monaco.editor.getModel(uri)

        if (!model) {
          monaco.editor.createModel(
            node.content,
            getLanguageFromPath(node.path),
            uri
          )
        } else if (
          activeFilePath !== node.path &&
          model.getValue() !== node.content
        ) {
          model.setValue(node.content)
        }
      }
    })
  }, [monaco, vfs, activeFilePath])

  const handleEditorChange = (value: string | undefined) => {
    if (!activeFilePath || value === undefined) return
    setLocalValue(value)
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current)
    saveTimeoutRef.current = setTimeout(() => {
      createFile(activeFilePath, value)
    }, 1000)
  }

  if (!activeFile || activeFile.type !== "file") {
    return (
      <div
        className="flex h-full w-full flex-col items-center justify-center gap-3"
        style={{ background: "hsl(var(--background))" }}
      >
        <div
          className="flex h-12 w-12 items-center justify-center rounded-2xl"
          style={{
            background: "hsl(var(--muted))",
            border: "1px solid hsl(var(--border))",
          }}
        >
          <HugeiconsIcon
            icon={SourceCodeIcon}
            size={22}
            className="text-primary/65"
          />
        </div>
        <p
          className="text-xs"
          style={{
            color: "hsl(var(--muted-foreground))",
            fontFamily: "'DM Mono', monospace",
          }}
        >
          Select a file from the explorer to start coding.
        </p>
      </div>
    )
  }

  const language = getLanguageFromPath(activeFile.path)
  const accentColor = getFileAccentColor(activeFile.name)

  return (
    <div
      className="flex h-full w-full flex-col"
      style={{ background: "hsl(var(--background))" }}
    >
      {/* Tab bar */}
      <div
        className="flex h-9 items-center overflow-x-auto"
        style={{
          background: "hsl(var(--muted) / 0.5)",
          borderBottom: "1px solid hsl(var(--border))",
        }}
      >
        {/* Active file tab */}
        <div
          className="relative flex h-full items-center gap-2 px-4 text-sm"
          style={{
            background: "hsl(var(--background))",
            borderRight: "1px solid hsl(var(--border))",
            color: "hsl(var(--foreground))",
          }}
        >
          {/* Accent indicator at top */}
          <div
            className="absolute inset-x-0 top-0 h-0.5 rounded-b-full"
            style={{ background: accentColor, opacity: 0.8 }}
          />
          <HugeiconsIcon
            icon={getFileIcon(activeFile.name)}
            size={14}
            className="shrink-0"
            style={{ color: accentColor }}
          />
          <span className="truncate text-xs font-medium">
            {activeFile.name}
          </span>
        </div>

        {/* Breadcrumb path hint */}
        <span
          className="ml-3 hidden text-[10px] sm:block"
          style={{
            color: "hsl(var(--muted-foreground))",
            fontFamily: "'DM Mono', monospace",
          }}
        >
          {activeFile.path}
        </span>
      </div>

      {/* Monaco editor */}
      <div className="flex-1 overflow-hidden">
        <Editor
          height="100%"
          path={`file:///${activeFile.path.replace(/^\/+/, "")}`}
          language={language}
          value={localValue}
          onChange={handleEditorChange}
          theme="vs-dark"
          options={{
            minimap: { enabled: false },
            fontSize: 13,
            fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
            fontLigatures: true,
            wordWrap: "on",
            padding: { top: 16, bottom: 16 },
            scrollBeyondLastLine: false,
            smoothScrolling: true,
            cursorBlinking: "smooth",
            cursorSmoothCaretAnimation: "on",
            lineNumbersMinChars: 3,
            renderLineHighlight: "gutter",
          }}
        />
      </div>
    </div>
  )
}
