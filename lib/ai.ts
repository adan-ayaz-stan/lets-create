// lib/ai.ts
import appConfig from "@/config/app.config"
import { createGoogleGenerativeAI } from "@ai-sdk/google"
import { createOpenAI } from "@ai-sdk/openai"
import { createOpenRouter } from "@openrouter/ai-sdk-provider"

// Use the official provider instead of createOpenAI
const openrouter = createOpenRouter({
  apiKey: process.env.OPENROUTER_API_KEY,
})

const moonshot = createOpenAI({
  baseURL: "https://api.moonshot.cn/v1",
  apiKey: process.env.MOONSHOT_API_KEY,
})

const google = createGoogleGenerativeAI({
  apiKey: process.env.GEMINI_API_KEY,
})

export function getModel(modelString: string) {
  const target = modelString || appConfig.ai.defaultModel

  if (target.startsWith("google/")) return google(target.replace("google/", ""))
  if (target.startsWith("openrouter/"))
    return openrouter(target.replace("openrouter/", ""))
  if (target.startsWith("moonshotai/"))
    return moonshot.chat(target.replace("moonshotai/", ""))

  return openrouter(appConfig.ai.defaultModel.replace("openrouter/", ""))
}
