"use client"

import { ScrollArea } from "@/components/ui/scroll-area"
import { FileSystemNode, useIDEStore } from "@/store/useIDEStore"
import { useState } from "react"

import {
  ArrowDown01Icon,
  ArrowRight01Icon,
  CssFileIcon,
  Delete02Icon,
  DocIcon,
  FileAddIcon,
  FileIcon,
  Folder01Icon,
  FolderAddIcon,
  FolderOpenIcon,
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

// Per-extension tint colors matching CodeEditor
function getFileIconColor(filename: string): string {
  const ext = filename.split(".").pop()?.toLowerCase()
  switch (ext) {
    case "ts":
    case "tsx":
      return "#3b82f6"
    case "js":
    case "jsx":
      return "#eab308"
    case "css":
      return "#a78bfa"
    case "html":
      return "#f97316"
    case "json":
      return "#94a3b8"
    default:
      return "#60a5fa"
  }
}

export default function FileExplorer() {
  const vfs = useIDEStore((state) => state.vfs)
  const activeFilePath = useIDEStore((state) => state.activeFilePath)
  const setActiveFile = useIDEStore((state) => state.setActiveFile)
  const createFile = useIDEStore((state) => state.createFile)
  const createDirectory = useIDEStore((state) => state.createDirectory)
  const deleteNode = useIDEStore((state) => state.deleteNode)

  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(
    new Set(["src"])
  )
  const [creatingItem, setCreatingItem] = useState<{
    parentPath: string
    type: "file" | "directory"
  } | null>(null)
  const [newItemName, setNewItemName] = useState("")

  const toggleFolder = (path: string) => {
    setExpandedFolders((prev) => {
      const next = new Set(prev)
      if (next.has(path)) next.delete(path)
      else next.add(path)
      return next
    })
  }

  const handleCreate = async (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      setCreatingItem(null)
      setNewItemName("")
      return
    }
    if (e.key === "Enter" && newItemName.trim()) {
      const name = newItemName.trim()
      const path = creatingItem?.parentPath
        ? `${creatingItem.parentPath}/${name}`
        : name

      if (creatingItem?.type === "file") {
        await createFile(path, "")
        setActiveFile(path)
      } else if (creatingItem?.type === "directory") {
        await createDirectory(path)
        setExpandedFolders((prev) => new Set(prev).add(path))
      }
      setCreatingItem(null)
      setNewItemName("")
    }
  }

  const getChildren = (dirPath: string): FileSystemNode[] => {
    const normalizedDir = dirPath === "" ? "" : `${dirPath}/`
    return Object.values(vfs)
      .filter((node) => {
        if (node.name === ".keep") return false
        if (dirPath === "") return !node.path.includes("/")
        return (
          node.path.startsWith(normalizedDir) &&
          node.path.substring(normalizedDir.length).indexOf("/") === -1
        )
      })
      .sort((a, b) => {
        if (a.type === b.type) return a.name.localeCompare(b.name)
        return a.type === "directory" ? -1 : 1
      })
  }

  const renderTree = (dirPath: string, depth: number = 0) => {
    const children = getChildren(dirPath)

    return (
      <div key={`dir-${dirPath}`}>
        {children.map((node) => {
          const isExpanded = expandedFolders.has(node.path)
          const isActive = activeFilePath === node.path
          const paddingLeft = `${depth * 12 + 8}px`

          if (node.type === "directory") {
            return (
              <div key={node.path}>
                <div
                  className="group flex cursor-pointer items-center justify-between py-1 pr-2 transition-colors"
                  style={{
                    paddingLeft,
                    background: "transparent",
                  }}
                  onMouseEnter={(e) => {
                    ;(e.currentTarget as HTMLDivElement).style.background =
                      "rgba(29, 78, 216, 0.06)"
                  }}
                  onMouseLeave={(e) => {
                    ;(e.currentTarget as HTMLDivElement).style.background =
                      "transparent"
                  }}
                  onClick={() => toggleFolder(node.path)}
                >
                  <div className="flex flex-1 items-center gap-1.5 overflow-hidden">
                    <HugeiconsIcon
                      icon={isExpanded ? ArrowDown01Icon : ArrowRight01Icon}
                      size={12}
                      className="shrink-0"
                      style={{ color: "#334155" }}
                    />
                    <HugeiconsIcon
                      icon={isExpanded ? FolderOpenIcon : Folder01Icon}
                      size={14}
                      className="shrink-0"
                      style={{ color: isExpanded ? "#60a5fa" : "#3b82f6" }}
                    />
                    <span
                      className="truncate text-xs font-medium"
                      style={{ color: "#94a3b8" }}
                    >
                      {node.name}
                    </span>
                  </div>

                  {/* Action buttons — fade in on hover */}
                  <div className="flex shrink-0 items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                    <button
                      className="rounded p-0.5 transition-colors"
                      style={{ color: "#334155" }}
                      onMouseEnter={(e) =>
                        (e.currentTarget.style.color = "#60a5fa")
                      }
                      onMouseLeave={(e) =>
                        (e.currentTarget.style.color = "#334155")
                      }
                      onClick={(e) => {
                        e.stopPropagation()
                        setExpandedFolders((prev) =>
                          new Set(prev).add(node.path)
                        )
                        setCreatingItem({ parentPath: node.path, type: "file" })
                      }}
                    >
                      <HugeiconsIcon icon={FileAddIcon} size={13} />
                    </button>
                    <button
                      className="rounded p-0.5 transition-colors"
                      style={{ color: "#334155" }}
                      onMouseEnter={(e) =>
                        (e.currentTarget.style.color = "#60a5fa")
                      }
                      onMouseLeave={(e) =>
                        (e.currentTarget.style.color = "#334155")
                      }
                      onClick={(e) => {
                        e.stopPropagation()
                        setExpandedFolders((prev) =>
                          new Set(prev).add(node.path)
                        )
                        setCreatingItem({
                          parentPath: node.path,
                          type: "directory",
                        })
                      }}
                    >
                      <HugeiconsIcon icon={FolderAddIcon} size={13} />
                    </button>
                    <button
                      className="rounded p-0.5 transition-colors"
                      style={{ color: "#334155" }}
                      onMouseEnter={(e) =>
                        (e.currentTarget.style.color = "#f87171")
                      }
                      onMouseLeave={(e) =>
                        (e.currentTarget.style.color = "#334155")
                      }
                      onClick={(e) => {
                        e.stopPropagation()
                        deleteNode(node.path)
                      }}
                    >
                      <HugeiconsIcon icon={Delete02Icon} size={13} />
                    </button>
                  </div>
                </div>
                {isExpanded && renderTree(node.path, depth + 1)}
              </div>
            )
          }

          return (
            <div
              key={node.path}
              className="group flex cursor-pointer items-center justify-between py-1 pr-2 transition-colors"
              style={{
                paddingLeft: `${depth * 12 + 24}px`,
                background: isActive
                  ? "rgba(29, 78, 216, 0.12)"
                  : "transparent",
                borderLeft: isActive
                  ? "2px solid rgba(59, 130, 246, 0.6)"
                  : "2px solid transparent",
              }}
              onMouseEnter={(e) => {
                if (!isActive)
                  (e.currentTarget as HTMLDivElement).style.background =
                    "rgba(29, 78, 216, 0.06)"
              }}
              onMouseLeave={(e) => {
                if (!isActive)
                  (e.currentTarget as HTMLDivElement).style.background =
                    "transparent"
              }}
              onClick={() => setActiveFile(node.path)}
            >
              <div className="flex flex-1 items-center gap-1.5 overflow-hidden">
                <HugeiconsIcon
                  icon={getFileIcon(node.name)}
                  size={13}
                  className="shrink-0"
                  style={{
                    color: isActive ? getFileIconColor(node.name) : "#334155",
                  }}
                />
                <span
                  className="truncate text-xs"
                  style={{ color: isActive ? "#93c5fd" : "#64748b" }}
                >
                  {node.name}
                </span>
              </div>
              <button
                className="shrink-0 rounded p-0.5 opacity-0 transition-all group-hover:opacity-100"
                style={{ color: "#334155" }}
                onMouseEnter={(e) => (e.currentTarget.style.color = "#f87171")}
                onMouseLeave={(e) => (e.currentTarget.style.color = "#334155")}
                onClick={(e) => {
                  e.stopPropagation()
                  deleteNode(node.path)
                }}
              >
                <HugeiconsIcon icon={Delete02Icon} size={12} />
              </button>
            </div>
          )
        })}

        {/* Inline create input */}
        {creatingItem?.parentPath === dirPath && (
          <div
            className="flex items-center gap-1.5 py-1 pr-2"
            style={{ paddingLeft: `${(depth + 1) * 12 + 8}px` }}
          >
            <HugeiconsIcon
              icon={
                creatingItem.type === "directory"
                  ? Folder01Icon
                  : SourceCodeIcon
              }
              size={13}
              className="shrink-0"
              style={{
                color:
                  creatingItem.type === "directory" ? "#3b82f6" : "#475569",
              }}
            />
            <input
              autoFocus
              className="h-5 w-full rounded px-1.5 text-xs outline-none"
              style={{
                background: "rgba(4, 18, 44, 0.8)",
                border: "1px solid rgba(59, 130, 246, 0.4)",
                color: "#e2e8f0",
                boxShadow: "0 0 8px rgba(59, 130, 246, 0.15)",
              }}
              value={newItemName}
              onChange={(e) => setNewItemName(e.target.value)}
              onKeyDown={handleCreate}
              onBlur={() => {
                setCreatingItem(null)
                setNewItemName("")
              }}
            />
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="flex h-full flex-col" style={{ background: "#020c1e" }}>
      {/* Header */}
      <div
        className="flex items-center justify-between p-2 px-3"
        style={{
          background: "rgba(4, 18, 44, 0.7)",
          borderBottom: "1px solid rgba(59, 130, 246, 0.1)",
        }}
      >
        <div className="flex items-center gap-2">
          <div
            className="h-3.5 w-0.5 rounded-full"
            style={{
              background: "linear-gradient(to bottom, #3b82f6, #0ea5e9)",
            }}
          />
          <span
            className="text-[10px] font-semibold tracking-widest uppercase"
            style={{ color: "#334155" }}
          >
            Workspace
          </span>
        </div>

        <div className="flex gap-1">
          <button
            className="rounded p-1 transition-colors"
            style={{ color: "#334155" }}
            title="New File at Root"
            onMouseEnter={(e) => (e.currentTarget.style.color = "#60a5fa")}
            onMouseLeave={(e) => (e.currentTarget.style.color = "#334155")}
            onClick={() => setCreatingItem({ parentPath: "", type: "file" })}
          >
            <HugeiconsIcon icon={FileAddIcon} size={14} />
          </button>
          <button
            className="rounded p-1 transition-colors"
            style={{ color: "#334155" }}
            title="New Folder at Root"
            onMouseEnter={(e) => (e.currentTarget.style.color = "#60a5fa")}
            onMouseLeave={(e) => (e.currentTarget.style.color = "#334155")}
            onClick={() =>
              setCreatingItem({ parentPath: "", type: "directory" })
            }
          >
            <HugeiconsIcon icon={FolderAddIcon} size={14} />
          </button>
        </div>
      </div>

      <ScrollArea className="flex-1 py-1">
        {renderTree("")}
        {/* Root-level create input */}
        {creatingItem?.parentPath === "" && (
          <div className="flex items-center gap-1.5 px-3 py-1">
            <HugeiconsIcon
              icon={
                creatingItem.type === "directory"
                  ? Folder01Icon
                  : SourceCodeIcon
              }
              size={13}
              style={{
                color:
                  creatingItem.type === "directory" ? "#3b82f6" : "#475569",
              }}
            />
            <input
              autoFocus
              className="h-5 w-full rounded px-1.5 text-xs outline-none"
              style={{
                background: "rgba(4, 18, 44, 0.8)",
                border: "1px solid rgba(59, 130, 246, 0.4)",
                color: "#e2e8f0",
                boxShadow: "0 0 8px rgba(59, 130, 246, 0.15)",
              }}
              value={newItemName}
              onChange={(e) => setNewItemName(e.target.value)}
              onKeyDown={handleCreate}
              onBlur={() => {
                setCreatingItem(null)
                setNewItemName("")
              }}
            />
          </div>
        )}
        {Object.keys(vfs).length === 0 && !creatingItem && (
          <div className="px-4 py-8 text-center">
            <p className="text-xs" style={{ color: "#1e3a5f" }}>
              No files in workspace.
            </p>
            <p className="mt-0.5 text-xs" style={{ color: "#1e3a5f" }}>
              Create one or ask the AI to scaffold a project.
            </p>
          </div>
        )}
      </ScrollArea>
    </div>
  )
}
