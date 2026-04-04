export function normalizeAndValidateVfsPath(path: string): string {
  const normalized = path.replace(/\\/g, "/").trim()

  if (!normalized) {
    throw new Error("Path cannot be empty")
  }

  if (normalized.startsWith("/") || /^[A-Za-z]:/.test(normalized)) {
    throw new Error(`Absolute paths are not allowed: ${path}`)
  }

  const segments = normalized.split("/")
  if (
    segments.some(
      (segment) => segment === "" || segment === "." || segment === ".."
    )
  ) {
    throw new Error(`Unsafe path segment in path: ${path}`)
  }

  return normalized
}
