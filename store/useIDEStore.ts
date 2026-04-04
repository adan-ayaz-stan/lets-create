// store/useIDEStore.ts
import { applyAIPatch } from "@/lib/patch-utils" // Assuming you created this from earlier
import {
  DEFAULT_PROJECT_RUNTIME_CONFIG,
  type ProjectTemplateRuntimeConfig,
} from "@/lib/project-templates/types"
import { WebContainer, WebContainerProcess } from "@webcontainer/api"
import { create } from "zustand"

export type FileSystemNode = {
  type: "file" | "directory"
  path: string
  name: string
  content?: string
  lastModified: number
}

interface IDEStore {
  // 1. Core WebContainer & Process State
  wcInstance: WebContainer | null
  bootStatus: "idle" | "booting" | "ready" | "error"
  isDevServerRestarting: boolean
  isLoadingProject: boolean
  devProcess: WebContainerProcess | null
  previewUrl: string | null
  previewRefreshVersion: number
  isAIGenerating: boolean
  terminalOutput: string
  projectRuntimeConfig: ProjectTemplateRuntimeConfig

  // 2. VFS & Editor State
  activeProjectId: string | null
  vfs: Record<string, FileSystemNode>
  activeFilePath: string | null
  activeWorkspaceTab: "code" | "preview"

  // 3. Process Actions
  bootContainer: () => Promise<void>
  loadProject: (
    projectId: string,
    initialFiles: Record<string, string>,
    runtimeConfig?: ProjectTemplateRuntimeConfig
  ) => Promise<void>
  appendTerminal: (text: string) => void
  setIsAIGenerating: (isGenerating: boolean) => void
  bumpPreviewRefreshVersion: () => void

  // runCommand for the AI to install packages
  runCommand: (command: string, args: string[]) => Promise<void>
  restartDevServer: (reason?: string) => Promise<void>

  // 4. VFS & Editor Actions
  setActiveFile: (path: string | null) => void
  setActiveWorkspaceTab: (tab: "code" | "preview") => void
  createFile: (path: string, content: string) => Promise<void>
  patchFile: (path: string, unidiffPatch: string) => Promise<string>
  searchWorkspace: (
    keyword: string
  ) => Array<{ path: string; line: number; text: string }>

  // Missing methods added here
  createDirectory: (path: string) => Promise<void>
  deleteNode: (path: string) => Promise<void>
  readFile: (path: string) => Promise<string | undefined>
  listDirectory: (path: string) => FileSystemNode[]
  syncProjectFilesFromServer: (
    projectId: string,
    paths?: string[]
  ) => Promise<void>

  // Workflow completion handler
  handleWorkflowComplete: (
    projectId: string,
    changedFiles: string[]
  ) => Promise<void>

  autoFixEnabled: boolean
  setAutoFixEnabled: (enabled: boolean) => void
}

let isBooting = false
let restartInFlight: Promise<void> | null = null
const isolationReloadKey = "wc:isolation-reload-attempted"

const RESTART_REQUIRED_FILE_PATTERN =
  /(^|\/)(vite\.config\.(js|ts|mjs|cjs)|tailwind\.config\.(js|ts|mjs|cjs)|postcss\.config\.(js|ts|mjs|cjs)|package\.json)$/

function isIsolationError(message: string): boolean {
  const normalized = message.toLowerCase()
  return (
    normalized.includes("sharedarraybuffer") ||
    normalized.includes("crossoriginisolated") ||
    normalized.includes("datacloneerror")
  )
}

function normalizeCommand(command: string, args: string[]): string {
  return [command, ...args].join(" ").toLowerCase().replace(/\s+/g, " ").trim()
}

function cloneRuntimeConfig(
  runtimeConfig: ProjectTemplateRuntimeConfig
): ProjectTemplateRuntimeConfig {
  return {
    install: {
      command: runtimeConfig.install.command,
      args: [...runtimeConfig.install.args],
    },
    dev: {
      command: runtimeConfig.dev.command,
      args: [...runtimeConfig.dev.args],
    },
  }
}

function formatCommand(command: string, args: string[]): string {
  return [command, ...args].join(" ").trim()
}

function hasTailwindSetup(vfs: Record<string, FileSystemNode>): boolean {
  const tailwindConfigPatterns = [
    /^tailwind\.config\.(js|cjs|mjs|ts)$/,
    /^postcss\.config\.(js|cjs|mjs|ts)$/,
  ]

  const hasConfigFile = Object.keys(vfs).some((path) =>
    tailwindConfigPatterns.some((pattern) => pattern.test(path))
  )

  const packageJson = vfs["package.json"]
  const packageJsonContent =
    packageJson?.type === "file" ? packageJson.content || "" : ""
  const hasTailwindDependency = /"tailwindcss"\s*:/.test(packageJsonContent)

  return hasConfigFile || hasTailwindDependency
}

function getBlockedCommandReason(
  command: string,
  args: string[],
  vfs: Record<string, FileSystemNode>
): string | null {
  const normalized = normalizeCommand(command, args)

  const startsDevServerPatterns = [
    /\b(npm|pnpm|yarn|bun)\s+(run\s+)?(dev|start|serve)\b/,
    /\bnext\s+dev\b/,
    /\bvite\s+dev\b/,
    /^vite$/,
    /\b(npx|pnpm\s+dlx|yarn\s+dlx)\s+vite\b/,
    /\b(npm|pnpm|yarn|bun)\s+exec\s+vite\b/,
  ]

  if (startsDevServerPatterns.some((pattern) => pattern.test(normalized))) {
    return "Blocked command: the dev server is already running. Do not run dev/start/serve commands in this workspace."
  }

  const isTailwindInitCommand = [
    /\btailwindcss\s+init\b/,
    /\bnpx\s+tailwindcss\s+init\b/,
    /\bpnpm\s+dlx\s+tailwindcss\s+init\b/,
    /\byarn\s+dlx\s+tailwindcss\s+init\b/,
    /\bnpm\s+exec\s+tailwindcss\s+init\b/,
  ].some((pattern) => pattern.test(normalized))

  if (isTailwindInitCommand && hasTailwindSetup(vfs)) {
    return "Blocked command: Tailwind appears to be already initialized in this project."
  }

  return null
}

export const useIDEStore = create<IDEStore>((set, get) => ({
  wcInstance: null,
  bootStatus: "idle",
  isDevServerRestarting: false,
  isLoadingProject: false,
  devProcess: null,
  previewUrl: null,
  previewRefreshVersion: 0,
  isAIGenerating: false,
  terminalOutput: "",
  projectRuntimeConfig: cloneRuntimeConfig(DEFAULT_PROJECT_RUNTIME_CONFIG),
  activeProjectId: null,
  vfs: {},
  activeFilePath: null,
  activeWorkspaceTab: "preview",

  autoFixEnabled: false,
  setAutoFixEnabled: (enabled) => set({ autoFixEnabled: enabled }),
  setIsAIGenerating: (isGenerating) => set({ isAIGenerating: isGenerating }),
  bumpPreviewRefreshVersion: () =>
    set((state) => ({
      previewRefreshVersion: state.previewRefreshVersion + 1,
    })),

  appendTerminal: (text) =>
    set((state) => ({
      terminalOutput:
        (state.terminalOutput.length > 60_000
          ? state.terminalOutput.slice(-30_000)
          : state.terminalOutput) + text,
    })),

  bootContainer: async () => {
    if (get().wcInstance || isBooting) return
    isBooting = true

    set({ bootStatus: "booting" })
    try {
      if (typeof window !== "undefined") {
        const secure = window.isSecureContext
        const isolated = window.crossOriginIsolated
        const currentUrl = window.location.href

        get().appendTerminal(
          `\n\r[WebContainer] Browser context: secure=${String(secure)}, crossOriginIsolated=${String(isolated)}, url=${currentUrl}\n\r`
        )

        if (isolated) {
          window.sessionStorage.removeItem(isolationReloadKey)
        }

        if (!secure) {
          throw new Error(
            "WebContainer requires a secure context (HTTPS) in production."
          )
        }

        if (!isolated) {
          const reloadedAlready =
            window.sessionStorage.getItem(isolationReloadKey) === "1"

          if (!reloadedAlready) {
            window.sessionStorage.setItem(isolationReloadKey, "1")
            get().appendTerminal(
              "\n\r[WebContainer] crossOriginIsolated=false; forcing one-time full reload to apply COOP/COEP headers.\n\r"
            )
            window.location.reload()
            return
          }

          throw new Error(
            "WebContainer requires cross-origin isolation. Ensure COOP/COEP headers are present and open the app via ."
          )
        }
      }

      const instance = await WebContainer.boot()
      instance.on("server-ready", (port, url) => set({ previewUrl: url }))

      // Removed `bootStatus: "ready"` from here!
      set({ wcInstance: instance })
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      const hint = isIsolationError(message)
        ? "\n\r[WebContainer] Isolation error detected. Check COOP/COEP response headers, then hard refresh (Ctrl+Shift+R).\n\r"
        : ""

      get().appendTerminal(
        `\n\rFailed to boot WebContainer: ${message}\n\r${hint}`
      )
      console.error("Failed to boot WebContainer", error)
      set({ bootStatus: "error" })
    } finally {
      isBooting = false
    }
  },

  loadProject: async (projectId, initialFiles, runtimeConfig) => {
    const {
      wcInstance,
      devProcess,
      isLoadingProject,
      appendTerminal,
      createFile,
      bootStatus,
    } = get()
    if (!wcInstance) throw new Error("WebContainer not booted")

    const resolvedRuntimeConfig = cloneRuntimeConfig(
      runtimeConfig || DEFAULT_PROJECT_RUNTIME_CONFIG
    )

    // Only skip if we're ALREADY loading this exact project right now
    // (prevents double-firing from StrictMode), not across navigations
    if (isLoadingProject) return

    appendTerminal(`\n\r--- Loading Project: ${projectId} ---\n\r`)

    const wasReady = bootStatus === "ready"

    set({
      isLoadingProject: true,
      activeProjectId: projectId,
      projectRuntimeConfig: resolvedRuntimeConfig,
      previewUrl: null,
      vfs: {},
      activeFilePath: null,
      activeWorkspaceTab: "preview",
      bootStatus: wasReady ? "ready" : "booting",
      isDevServerRestarting: wasReady,
    })

    if (devProcess) {
      appendTerminal("Stopping previous dev server...")
      devProcess.kill()
      set({ devProcess: null })
    }

    // Load files into VFS and WebContainer natively
    for (const [path, content] of Object.entries(initialFiles)) {
      await createFile(path, content)
    }

    appendTerminal(
      `Resolving dependencies (${formatCommand(resolvedRuntimeConfig.install.command, resolvedRuntimeConfig.install.args)})...`
    )
    const installProcess = await wcInstance.spawn(
      resolvedRuntimeConfig.install.command,
      resolvedRuntimeConfig.install.args
    )
    installProcess.output.pipeTo(new WritableStream({ write: appendTerminal }))

    if ((await installProcess.exit) !== 0) {
      appendTerminal("Error during dependency installation.")
      set({
        bootStatus: "error",
        isLoadingProject: false,
        isDevServerRestarting: false,
      })
      return
    }

    appendTerminal(
      `Starting dev server (${formatCommand(resolvedRuntimeConfig.dev.command, resolvedRuntimeConfig.dev.args)})...`
    )
    const startProcess = await wcInstance.spawn(
      resolvedRuntimeConfig.dev.command,
      resolvedRuntimeConfig.dev.args
    )

    // 🟢 FINALLY! Set ready only when the dev server is spawned
    set({
      devProcess: startProcess,
      bootStatus: "ready",
      isLoadingProject: false,
    })

    startProcess.output.pipeTo(new WritableStream({ write: appendTerminal }))
  },

  // <-- Updated to force switch to code tab when a file is clicked/opened
  setActiveFile: (path) =>
    set({ activeFilePath: path, activeWorkspaceTab: "code" }),

  // <-- Added setter for the UI toggle
  setActiveWorkspaceTab: (tab) => set({ activeWorkspaceTab: tab }),

  createFile: async (path, content) => {
    const { wcInstance, vfs, activeProjectId } = get()
    const newVfs = { ...vfs }

    // 1. Create the actual file node
    const newNode: FileSystemNode = {
      type: "file",
      path,
      name: path.split("/").pop()!,
      content,
      lastModified: Date.now(),
    }
    newVfs[path] = newNode

    // 2. Ensure all parent directories exist in the VFS state
    const parts = path.split("/")
    let currentPath = ""

    // Loop through all parts except the last one (which is the file name)
    for (let i = 0; i < parts.length - 1; i++) {
      currentPath = currentPath ? `${currentPath}/${parts[i]}` : parts[i]

      // If this directory doesn't exist in our state yet, create it
      if (!newVfs[currentPath]) {
        newVfs[currentPath] = {
          type: "directory",
          path: currentPath,
          name: parts[i],
          lastModified: Date.now(),
        }
      }
    }

    // 3. Update the Zustand store with the file and its directories
    set({ vfs: newVfs })

    // 4. Write to the actual WebContainer file system
    if (wcInstance) {
      const dirPath = path.substring(0, path.lastIndexOf("/"))
      if (dirPath) await wcInstance.fs.mkdir(dirPath, { recursive: true })
      await wcInstance.fs.writeFile(path, content)
    }

    // 5. --- NEW: Sync to Database ---
    // This runs in the background (fire-and-forget) so it doesn't block the UI
    if (activeProjectId) {
      fetch(`/api/projects/${activeProjectId}/files`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          // Your API expects a record of files: { "path/to/file": "content" }
          files: { [path]: content },
        }),
      }).catch((err) => console.error(`Failed to sync ${path} to DB:`, err))
    }
  },

  patchFile: async (path, unidiffPatch) => {
    const { vfs, createFile } = get()
    const file = vfs[path]
    if (!file || file.type !== "file")
      throw new Error(`File ${path} does not exist.`)

    const newContent = applyAIPatch(file.content || "", unidiffPatch)
    await createFile(path, newContent)

    set({ activeFilePath: path, activeWorkspaceTab: "code" })

    return newContent
  },

  searchWorkspace: (keyword) => {
    const { vfs } = get()
    const results: Array<{ path: string; line: number; text: string }> = []
    const lowerKeyword = keyword.toLowerCase()

    Object.values(vfs).forEach((node) => {
      if (node.type === "file" && typeof node.content === "string") {
        node.content.split("\n").forEach((lineText, index) => {
          if (lineText.toLowerCase().includes(lowerKeyword)) {
            results.push({
              path: node.path,
              line: index + 1,
              text: lineText.trim(),
            })
          }
        })
      }
    })
    return results
  },

  // Missing implementations added below
  createDirectory: async (path) => {
    const { wcInstance, vfs, activeProjectId } = get()
    const newNode: FileSystemNode = {
      type: "directory",
      path,
      name: path.split("/").pop()!,
      lastModified: Date.now(),
    }

    set({ vfs: { ...vfs, [path]: newNode } })

    if (wcInstance) {
      await wcInstance.fs.mkdir(path, { recursive: true })
    }

    // --- Persist empty folder by saving a hidden .keep file ---
    if (activeProjectId) {
      const keepFilePath = `${path}/.keep`
      fetch(`/api/projects/${activeProjectId}/files`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ files: { [keepFilePath]: "" } }),
      }).catch(console.error)
    }
  },

  deleteNode: async (path) => {
    const { wcInstance, vfs, activeFilePath, activeProjectId } = get()
    const newVfs = { ...vfs }

    // Remove the exact node and any children if it's a directory
    Object.keys(newVfs).forEach((key) => {
      if (key === path || key.startsWith(`${path}/`)) {
        delete newVfs[key]
      }
    })

    set({
      vfs: newVfs,
      activeFilePath:
        activeFilePath === path || activeFilePath?.startsWith(`${path}/`)
          ? null
          : activeFilePath,
    })

    if (wcInstance) {
      await wcInstance.fs
        .rm(path, { recursive: true, force: true })
        .catch(console.error)
    }

    // 4. --- Remove from Postgres ---
    if (activeProjectId) {
      fetch(
        `/api/projects/${activeProjectId}/files?path=${encodeURIComponent(path)}`,
        {
          method: "DELETE",
        }
      ).catch((err) => console.error(`Failed to delete ${path} from DB:`, err))
    }
  },

  readFile: async (path) => {
    const { vfs, wcInstance } = get()
    const file = vfs[path]

    if (file && file.content !== undefined) {
      return file.content
    }

    if (wcInstance) {
      try {
        const content = await wcInstance.fs.readFile(path, "utf-8")
        return content
      } catch (error) {
        console.error(`Failed to read file ${path} from WebContainer`, error)
        return undefined
      }
    }
    return undefined
  },

  listDirectory: (path) => {
    const { vfs } = get()
    // If path is root ('/'), we look for items with no slashes in their path
    const normalizedPath = path === "/" || path === "" ? "" : path

    return Object.values(vfs).filter((node) => {
      const parentDir = node.path.substring(0, node.path.lastIndexOf("/"))
      return parentDir === normalizedPath
    })
  },

  restartDevServer: async (reason) => {
    const { wcInstance, devProcess, appendTerminal, projectRuntimeConfig } =
      get()

    if (!wcInstance) {
      throw new Error("WebContainer not initialized")
    }

    if (restartInFlight) {
      appendTerminal(
        "\n\r[WebContainer] Restart already in progress. Waiting...\n\r"
      )
      await restartInFlight
      return
    }

    restartInFlight = (async () => {
      const reasonText = reason?.trim() ? ` (${reason.trim()})` : ""
      appendTerminal(
        `\n\r[WebContainer] Restarting dev server${reasonText}...\n\r`
      )

      set({ bootStatus: "booting", isDevServerRestarting: true })

      try {
        if (devProcess) {
          appendTerminal("[WebContainer] Stopping current dev server...\n\r")
          devProcess.kill()
          await new Promise((resolve) => setTimeout(resolve, 200))
        }

        appendTerminal(
          `[WebContainer] Starting ${formatCommand(projectRuntimeConfig.dev.command, projectRuntimeConfig.dev.args)}...\n\r`
        )

        const startProcess = await wcInstance.spawn(
          projectRuntimeConfig.dev.command,
          projectRuntimeConfig.dev.args
        )

        set({
          devProcess: startProcess,
          bootStatus: "ready",
          isDevServerRestarting: false,
        })

        startProcess.output
          .pipeTo(new WritableStream({ write: appendTerminal }))
          .catch(() => {
            appendTerminal(
              "\n\r[WebContainer] Dev server output stream closed.\n\r"
            )
          })

        void startProcess.exit.then((exitCode) => {
          if (exitCode !== 0) {
            appendTerminal(
              `\n\r[WebContainer] Dev server exited with code ${exitCode}.\n\r`
            )
            set({ bootStatus: "error", isDevServerRestarting: false })
          }
        })

        appendTerminal("[WebContainer] Dev server restarted successfully.\n\r")
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        appendTerminal(
          `\n\r[WebContainer] Failed to restart dev server: ${message}\n\r`
        )
        set({ bootStatus: "error", isDevServerRestarting: false })
        throw error
      }
    })()

    try {
      await restartInFlight
    } finally {
      restartInFlight = null
    }
  },

  syncProjectFilesFromServer: async (projectId, paths) => {
    const { wcInstance, vfs } = get()
    const response = await fetch(`/api/projects/${projectId}/files`)

    if (!response.ok) {
      throw new Error(`Failed to sync files from server: ${response.status}`)
    }

    const payload = (await response.json()) as {
      files?: Record<string, string>
    }
    const serverFiles = payload.files || {}
    const targetPaths =
      paths && paths.length > 0
        ? paths.filter((path) => path in serverFiles)
        : Object.keys(serverFiles)

    if (targetPaths.length === 0) return

    const nextVfs = { ...vfs }

    for (const filePath of targetPaths) {
      const content = serverFiles[filePath] ?? ""

      nextVfs[filePath] = {
        type: "file",
        path: filePath,
        name: filePath.split("/").pop() || filePath,
        content,
        lastModified: Date.now(),
      }

      const parts = filePath.split("/")
      let currentPath = ""
      for (let i = 0; i < parts.length - 1; i++) {
        currentPath = currentPath ? `${currentPath}/${parts[i]}` : parts[i]
        if (!nextVfs[currentPath]) {
          nextVfs[currentPath] = {
            type: "directory",
            path: currentPath,
            name: parts[i],
            lastModified: Date.now(),
          }
        }
      }

      if (wcInstance) {
        const dirPath = filePath.substring(0, filePath.lastIndexOf("/"))
        if (dirPath) {
          await wcInstance.fs.mkdir(dirPath, { recursive: true })
        }
        await wcInstance.fs.writeFile(filePath, content)
      }
    }

    set((state) => ({
      vfs: nextVfs,
      previewRefreshVersion: state.previewRefreshVersion + 1,
    }))
  },

  runCommand: async (command: string, args: string[]) => {
    const { wcInstance, appendTerminal, vfs } = get()
    if (!wcInstance) throw new Error("WebContainer not initialized")

    const blockReason = getBlockedCommandReason(command, args, vfs)
    if (blockReason) {
      appendTerminal(`\n\r[Command blocked] ${blockReason}\n\r`)
      throw new Error(blockReason)
    }

    // Show what command is being run
    appendTerminal(`\n\r$ ${command} ${args.join(" ")}\n\r`)

    // Run the process in the WebContainer
    const process = await wcInstance.spawn(command, args)

    // 📢 PIPE THE OUTPUT TO THE TERMINAL!
    process.output.pipeTo(new WritableStream({ write: appendTerminal }))

    // Wait for the process to finish before letting the AI continue
    const exitCode = await process.exit

    if (exitCode !== 0) {
      throw new Error(`Command failed with exit code ${exitCode}`)
    }
  },

  handleWorkflowComplete: async (projectId, changedFiles) => {
    const {
      bumpPreviewRefreshVersion,
      restartDevServer,
      syncProjectFilesFromServer,
    } = get()

    // Sync changed files from server
    await syncProjectFilesFromServer(projectId, changedFiles)

    // Check if any changed file requires a dev server restart
    const shouldRestart = changedFiles.some((path) =>
      RESTART_REQUIRED_FILE_PATTERN.test(path)
    )

    if (shouldRestart) {
      await restartDevServer("Config file changed by autonomous workflow")
    }

    bumpPreviewRefreshVersion()
  },
}))
