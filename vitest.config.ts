import react from "@vitejs/plugin-react"
import { playwright } from "@vitest/browser-playwright"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { defineConfig } from "vitest/config"

const __dirname = path.dirname(fileURLToPath(import.meta.url))

export default defineConfig({
  plugins: [react()],
  resolve: {
    tsconfigPaths: true,
    alias: {
      "@": __dirname,
    },
  },
  test: {
    clearMocks: true,
    coverage: {
      provider: "v8",
      include: ["lib/agent/**", "components/app/generation/**"],
    },
    browser: {
      provider: playwright(),
    },
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          environment: "node",
          include: ["**/*.test.ts"],
          exclude: [
            "**/node_modules/**",
            "**/.git/**",
            "**/.next/**",
            "**/dist/**",
            "**/coverage/**",
            "**/*.component.test.tsx",
          ],
        },
      },
      {
        extends: true,
        test: {
          name: "component",
          include: ["components/**/*.component.test.tsx"],
          exclude: [
            "**/node_modules/**",
            "**/.git/**",
            "**/.next/**",
            "**/dist/**",
            "**/coverage/**",
          ],
          setupFiles: ["./test/component.setup.ts"],
          browser: {
            enabled: true,
            instances: [{ browser: "chromium" }],
          },
        },
      },
    ],
  },
})
