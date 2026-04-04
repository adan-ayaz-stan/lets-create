import { describe, expect, it } from "vitest"
import { normalizeAndValidateVfsPath } from "./path-safety"

describe("normalizeAndValidateVfsPath", () => {
  it("rejects empty paths", () => {
    expect(() => normalizeAndValidateVfsPath("   ")).toThrow(
      "Path cannot be empty"
    )
  })

  it("rejects absolute unix paths", () => {
    expect(() => normalizeAndValidateVfsPath("/etc/passwd")).toThrow(
      "Absolute paths are not allowed"
    )
  })

  it("rejects absolute windows paths", () => {
    expect(() => normalizeAndValidateVfsPath("C:\\windows\\system32")).toThrow(
      "Absolute paths are not allowed"
    )
  })

  it("rejects traversal and unsafe path segments", () => {
    expect(() => normalizeAndValidateVfsPath("../secret.txt")).toThrow(
      "Unsafe path segment"
    )
    expect(() => normalizeAndValidateVfsPath("src//App.tsx")).toThrow(
      "Unsafe path segment"
    )
    expect(() => normalizeAndValidateVfsPath("src/./App.tsx")).toThrow(
      "Unsafe path segment"
    )
    expect(() => normalizeAndValidateVfsPath("./src/App.tsx")).toThrow(
      "Unsafe path segment"
    )
  })

  it("normalizes windows separators for valid relative paths", () => {
    expect(normalizeAndValidateVfsPath("src\\components\\Hero.tsx")).toBe(
      "src/components/Hero.tsx"
    )
  })

  it("accepts clean relative paths", () => {
    expect(normalizeAndValidateVfsPath("src/components/Hero.tsx")).toBe(
      "src/components/Hero.tsx"
    )
  })
})
