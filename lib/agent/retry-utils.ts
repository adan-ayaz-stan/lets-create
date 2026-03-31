// lib/agent/retry-utils.ts
type RetryOptions = {
  maxAttempts?: number
  initialDelayMs?: number
  maxDelayMs?: number
  backoffMultiplier?: number
  jitterRatio?: number
  retryOn?: (error: unknown) => boolean
  onRetry?: (attempt: number, error: unknown, nextDelayMs: number) => void
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function withJitter(delayMs: number, jitterRatio: number) {
  const jitter = delayMs * jitterRatio
  const offset = (Math.random() * 2 - 1) * jitter
  return Math.max(0, Math.round(delayMs + offset))
}

function collectErrorStrings(error: unknown): string[] {
  if (error == null) return []

  if (typeof error === "string") return [error]

  if (error instanceof Error) {
    return [error.message, error.name]
  }

  if (typeof error === "object") {
    const obj = error as Record<string, unknown>
    const out: string[] = []

    const directKeys = ["message", "code", "type", "error", "error_type"]
    for (const key of directKeys) {
      const value = obj[key]
      if (typeof value === "string" || typeof value === "number") {
        out.push(String(value))
      }
    }

    const metadata = obj.metadata
    if (metadata && typeof metadata === "object") {
      const md = metadata as Record<string, unknown>
      for (const key of ["error_type", "code", "message"]) {
        const value = md[key]
        if (typeof value === "string" || typeof value === "number") {
          out.push(String(value))
        }
      }
    }

    return out
  }

  return [String(error)]
}

export function isRetryableModelError(error: unknown) {
  const message = collectErrorStrings(error).join(" ").toLowerCase()

  return [
    "timeout",
    "network",
    "connection lost",
    "provider_unavailable",
    "provider unavailable",
    "temporarily unavailable",
    "service unavailable",
    "gateway timeout",
    "too many requests",
    "rate limit",
    "econnrefused",
    "429",
    "500",
    "502",
    "503",
    "504",
    "econnreset",
    "socket hang up",
    "fetch failed",
  ].some((keyword) => message.includes(keyword))
}

export async function withExponentialBackoff<T>(
  action: () => Promise<T>,
  {
    maxAttempts = 3,
    initialDelayMs = 600,
    maxDelayMs = 6000,
    backoffMultiplier = 2,
    jitterRatio = 0.2,
    retryOn = isRetryableModelError,
    onRetry,
  }: RetryOptions = {}
): Promise<T> {
  let attempt = 1
  let delayMs = initialDelayMs

  while (true) {
    try {
      return await action()
    } catch (error) {
      const canRetry = attempt < maxAttempts && retryOn(error)
      if (!canRetry) throw error

      const nextDelay = withJitter(Math.min(delayMs, maxDelayMs), jitterRatio)
      onRetry?.(attempt, error, nextDelay)
      await sleep(nextDelay)

      attempt += 1
      delayMs = Math.min(Math.round(delayMs * backoffMultiplier), maxDelayMs)
    }
  }
}
