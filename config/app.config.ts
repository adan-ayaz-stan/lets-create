// Application Configuration
// Adapted from open-lovable-main/config/app.config.ts
// Primary model: Kimi K2.5 from Moonshot AI. E2B/Vercel replaced with WebContainers.

export const appConfig = {
  // App Metadata
  app: {
    name: "Let's Create",
    description: "AI-powered browser-native app builder using WebContainers.",
  },

  // WebContainer Configuration
  webcontainer: {
    // Time to wait for npm install (milliseconds)
    installTimeout: 120000,

    // Time to wait for dev server ready (milliseconds)
    devServerStartupDelay: 15000,

    // CSS rebuild delay after HMR (milliseconds)
    cssRebuildDelay: 1500,

    // Dev server port (Vite default)
    devPort: 5173,

    // Working directory in WebContainer
    workingDirectory: "/app",
  },

  // AI Model Configuration
  ai: {
    defaultModel: "openrouter/minimax/minimax-m2.5",

    // Available models
    availableModels: [
      "moonshotai/kimi-k2.5",
      "openrouter/minimax/minimax-m2.5",
      "google/gemini-2.5-flash",
      "google/gemini-3-pro",
    ],

    // Model display names
    modelDisplayNames: {
      "moonshotai/kimi-k2.5": "Kimi K2.5",
      "openrouter/minimax/minimax-m2.5": "MiniMax 2.5",
      "google/gemini-2.5-flash": "Gemini 2.5 Flash",
      "google/gemini-3-pro": "Gemini 3 Pro",
    } as Record<string, string>,

    // Temperature settings
    defaultTemperature: 0.7,

    // Max tokens for code generation
    maxTokens: 8000,

    // Max tokens for truncation recovery
    truncationRecoveryMaxTokens: 4000,

    // Daily message limit per user
    userDailyMessageLimit: 15,
  },

  // Code Application Configuration
  codeApplication: {
    // Delay after applying code before refreshing iframe (milliseconds)
    defaultRefreshDelay: 2000,

    // Delay when packages are installed (milliseconds)
    packageInstallRefreshDelay: 8000,

    // Enable/disable automatic truncation recovery
    enableTruncationRecovery: false,

    // Maximum number of truncation recovery attempts per file
    maxTruncationRecoveryAttempts: 1,
  },

  // UI Configuration
  ui: {
    showModelSelector: true,
    showStatusIndicator: true,
    animationDuration: 200,
    toastDuration: 3000,
    maxChatMessages: 100,
    maxRecentMessagesContext: 20,
  },

  // Development Configuration
  dev: {
    enableDebugLogging: process.env.NODE_ENV === "development",
    enablePerformanceMonitoring: false,
    logApiResponses: process.env.NODE_ENV === "development",
  },

  // Package Installation Configuration
  packages: {
    useLegacyPeerDeps: true,
    installTimeout: 120000,
    autoRestartVite: true,
  },

  // File Management Configuration
  files: {
    excludePatterns: [
      "node_modules/**",
      ".git/**",
      ".next/**",
      "dist/**",
      "build/**",
      "*.log",
      ".DS_Store",
    ],
    maxFileSize: 1024 * 1024, // 1MB
    textFileExtensions: [
      ".js",
      ".jsx",
      ".ts",
      ".tsx",
      ".css",
      ".scss",
      ".sass",
      ".html",
      ".xml",
      ".svg",
      ".json",
      ".yml",
      ".yaml",
      ".md",
      ".txt",
      ".env",
      ".gitignore",
    ],
  },

  // API Configuration
  api: {
    maxRetries: 3,
    retryDelay: 1000,
    requestTimeout: 30000,
  },
}

export function getConfig<K extends keyof typeof appConfig>(
  key: K
): (typeof appConfig)[K] {
  return appConfig[key]
}

export function getConfigValue(path: string): any {
  return path.split(".").reduce((obj: any, key) => obj?.[key], appConfig)
}

export default appConfig
