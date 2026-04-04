import "server-only"

import { reactViteTemplate } from "@/components/app/generation/template"
import { readdir, readFile } from "node:fs/promises"
import path from "node:path"
import { getProjectTemplateById, type ProjectTemplateId } from "./registry"

const IGNORED_DIRECTORIES = new Set([
  ".git",
  "node_modules",
  "dist",
  "build",
  ".next",
])

const IGNORED_FILENAMES = new Set(["bun.lockb"])

const IGNORED_EXTENSIONS = new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".webp",
  ".ico",
  ".woff",
  ".woff2",
  ".ttf",
  ".eot",
  ".otf",
  ".zip",
  ".gz",
  ".mp3",
  ".mp4",
  ".pdf",
])

function toPosixPath(filePath: string): string {
  return filePath.split(path.sep).join("/")
}

async function readTemplateDirectory(
  templateRoot: string
): Promise<Record<string, string>> {
  const templateFiles: Record<string, string> = {}

  async function walk(currentDirectory: string): Promise<void> {
    const entries = await readdir(currentDirectory, { withFileTypes: true })

    for (const entry of entries) {
      const absolutePath = path.join(currentDirectory, entry.name)

      if (entry.isDirectory()) {
        if (IGNORED_DIRECTORIES.has(entry.name)) {
          continue
        }

        await walk(absolutePath)
        continue
      }

      if (!entry.isFile()) {
        continue
      }

      if (IGNORED_FILENAMES.has(entry.name)) {
        continue
      }

      const extension = path.extname(entry.name).toLowerCase()
      if (IGNORED_EXTENSIONS.has(extension)) {
        continue
      }

      const fileBuffer = await readFile(absolutePath)

      // Skip binary files while keeping the loader filesystem-driven.
      if (fileBuffer.includes(0)) {
        continue
      }

      const relativePath = path.relative(templateRoot, absolutePath)
      templateFiles[toPosixPath(relativePath)] = fileBuffer.toString("utf-8")
    }
  }

  await walk(templateRoot)

  return templateFiles
}

export async function getTemplateFiles(
  templateId: ProjectTemplateId
): Promise<Record<string, string>> {
  const template = getProjectTemplateById(templateId)

  if (template.source === "inline") {
    return { ...reactViteTemplate }
  }

  if (!template.directoryName) {
    throw new Error(`Template ${template.id} is missing a directoryName.`)
  }

  const templateRoot = path.join(
    process.cwd(),
    "project_templates",
    template.directoryName
  )

  return readTemplateDirectory(templateRoot)
}
