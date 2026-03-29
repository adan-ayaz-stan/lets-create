"use client"

import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { appConfig } from "@/config/app.config"
import {
  ArrowRight01Icon,
  Loading03Icon,
  MagicWand01Icon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { motion } from "motion/react"
import { KeyboardEvent, useEffect, useRef, useState } from "react"

interface HeroInputProps {
  value: string
  onChange: (value: string) => void
  onSubmit: (model: string) => void
  placeholder?: string
  className?: string
  disabled?: boolean
}

export default function HeroInput({
  value,
  onChange,
  onSubmit,
  placeholder = "Describe what you want to build...",
  className = "",
  disabled = false,
}: HeroInputProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const [selectedModel, setSelectedModel] = useState(appConfig.ai.defaultModel)
  const [isFocused, setIsFocused] = useState(false)

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto"
      textareaRef.current.style.height = textareaRef.current.scrollHeight + "px"
    }
  }, [value])

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      if (value.trim() && !disabled) onSubmit(selectedModel)
    }
  }

  return (
    <div className={`mx-auto w-full max-w-2xl ${className}`}>
      <motion.div
        animate={{
          boxShadow: isFocused
            ? "0 0 0 1px rgba(59, 130, 246, 0.5), 0 0 32px rgba(29, 78, 216, 0.25), 0 8px 32px rgba(0,0,0,0.4)"
            : "0 0 0 1px rgba(59, 130, 246, 0.15), 0 8px 24px rgba(0,0,0,0.3)",
        }}
        transition={{ duration: 0.2 }}
        className="relative max-h-60 overflow-y-auto rounded-2xl"
        style={{
          background: "rgba(4, 18, 44, 0.8)",
          backdropFilter: "blur(12px)",
          border: "1px solid rgba(59, 130, 246, 0.2)",
        }}
      >
        {/* Subtle inner glow at top */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-px"
          style={{
            background:
              "linear-gradient(90deg, transparent, rgba(59, 130, 246, 0.4), transparent)",
          }}
        />

        {/* Textarea row */}
        <label
          className="flex items-start gap-3 p-4"
          style={{ borderBottom: "1px solid rgba(59, 130, 246, 0.1)" }}
        >
          <motion.div
            animate={{ opacity: isFocused ? 0.9 : 0.35 }}
            transition={{ duration: 0.2 }}
          >
            <HugeiconsIcon
              icon={MagicWand01Icon}
              size={20}
              className="mt-0.5 shrink-0 text-blue-400"
            />
          </motion.div>
          <textarea
            ref={textareaRef}
            className="min-h-6 w-full resize-none bg-transparent text-sm leading-6 outline-none"
            style={{
              color: "#e2e8f0",
              height: "auto",
              overflow: "hidden",
            }}
            placeholder={placeholder}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            rows={1}
            disabled={disabled}
            onInput={(e) => {
              const target = e.target as HTMLTextAreaElement
              target.style.height = "auto"
              target.style.height = target.scrollHeight + "px"
            }}
          />
        </label>

        {/* Toolbar row */}
        <div className="sticky right-0 bottom-0 flex items-center justify-between p-2 px-3">
          {/* Model selector */}
          <div className="flex items-center gap-2 px-1">
            <span
              className="hidden text-xs sm:inline"
              style={{ color: "#475569" }}
            >
              Model
            </span>
            <Select
              value={selectedModel}
              onValueChange={setSelectedModel}
              disabled={disabled}
            >
              <SelectTrigger
                className="h-8 w-36 border-transparent text-xs focus:ring-0 focus:ring-offset-0"
                style={{
                  background: "rgba(29, 78, 216, 0.1)",
                  border: "1px solid rgba(59, 130, 246, 0.18)",
                  color: "#7dd3fc",
                }}
              >
                <SelectValue placeholder="Select a model" />
              </SelectTrigger>
              <SelectContent
                style={{
                  background: "#040d24",
                  border: "1px solid rgba(59, 130, 246, 0.2)",
                }}
              >
                {appConfig.ai.availableModels.map((m) => (
                  <SelectItem
                    key={m}
                    value={m}
                    className="text-xs"
                    style={{ color: "#93c5fd" }}
                  >
                    {appConfig.ai.modelDisplayNames?.[m] || m}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Submit button */}
          <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
            <Button
              onClick={() => onSubmit(selectedModel)}
              disabled={!value.trim() || disabled}
              size="sm"
              className="gap-2 text-xs font-semibold"
              style={{
                background:
                  value.trim() && !disabled
                    ? "linear-gradient(135deg, #1d4ed8, #0ea5e9)"
                    : "rgba(29, 78, 216, 0.2)",
                border: "1px solid rgba(59, 130, 246, 0.3)",
                color: value.trim() && !disabled ? "#ffffff" : "#475569",
                boxShadow:
                  value.trim() && !disabled
                    ? "0 0 16px rgba(59, 130, 246, 0.3)"
                    : "none",
              }}
            >
              {disabled ? (
                <>
                  <HugeiconsIcon
                    icon={Loading03Icon}
                    size={14}
                    className="animate-spin"
                  />
                  Generating...
                </>
              ) : (
                <>
                  Build it
                  <HugeiconsIcon icon={ArrowRight01Icon} size={14} />
                </>
              )}
            </Button>
          </motion.div>
        </div>
      </motion.div>

      {/* Hint text */}
      <p className="mt-2 text-center text-xs" style={{ color: "#334155" }}>
        Press{" "}
        <kbd
          className="rounded px-1 py-0.5 text-[10px]"
          style={{
            background: "rgba(29, 78, 216, 0.12)",
            border: "1px solid rgba(59, 130, 246, 0.2)",
            color: "#64748b",
          }}
        >
          Enter
        </kbd>{" "}
        to generate ·{" "}
        <kbd
          className="rounded px-1 py-0.5 text-[10px]"
          style={{
            background: "rgba(29, 78, 216, 0.12)",
            border: "1px solid rgba(59, 130, 246, 0.2)",
            color: "#64748b",
          }}
        >
          Shift+Enter
        </kbd>{" "}
        for new line
      </p>
    </div>
  )
}
