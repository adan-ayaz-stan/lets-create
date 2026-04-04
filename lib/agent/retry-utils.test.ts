import { describe, expect, it, vi } from "vitest"
import { isRetryableModelError, withExponentialBackoff } from "./retry-utils"

describe("isRetryableModelError", () => {
  it("matches known transient model/provider errors", () => {
    const retryableMessages = [
      "429 too many requests",
      "503 service unavailable",
      "rate limit reached",
      "provider_unavailable",
      "socket hang up",
    ]

    for (const message of retryableMessages) {
      expect(isRetryableModelError(new Error(message))).toBe(true)
    }
  })

  it("does not retry non-transient errors", () => {
    expect(isRetryableModelError(new Error("invalid schema"))).toBe(false)
  })
})

describe("withExponentialBackoff", () => {
  it("retries up to maxAttempts for retryable errors", async () => {
    const action = vi
      .fn<() => Promise<string>>()
      .mockRejectedValue(new Error("503 service unavailable"))

    await expect(
      withExponentialBackoff(action, {
        maxAttempts: 3,
        initialDelayMs: 0,
        maxDelayMs: 0,
        jitterRatio: 0,
      })
    ).rejects.toThrow("503 service unavailable")

    expect(action).toHaveBeenCalledTimes(3)
  })

  it("stops immediately for non-retryable errors", async () => {
    const action = vi
      .fn<() => Promise<string>>()
      .mockRejectedValue(new Error("invalid schema"))

    await expect(
      withExponentialBackoff(action, {
        maxAttempts: 5,
        initialDelayMs: 0,
        maxDelayMs: 0,
        jitterRatio: 0,
      })
    ).rejects.toThrow("invalid schema")

    expect(action).toHaveBeenCalledTimes(1)
  })
})
