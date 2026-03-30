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

export function isRetryableModelError(error: unknown) {
  const message = (
    error instanceof Error ? error.message : String(error)
  ).toLowerCase()

  return [
    "timeout",
    "network",
    "temporarily unavailable",
    "service unavailable",
    "gateway timeout",
    "too many requests",
    "rate limit",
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
