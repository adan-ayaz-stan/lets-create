// components/HeroInput.tsx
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

type TemplateOption = {
  id: string
  name: string
  description?: string
}

interface HeroInputProps {
  value: string
  onChange: (value: string) => void
  onSubmit: (model: string, templateId: string) => void
  templateOptions?: TemplateOption[]
  defaultTemplateId?: string
  placeholder?: string
  className?: string
  disabled?: boolean
}

export default function HeroInput({
  value,
  onChange,
  onSubmit,
  templateOptions = [],
  defaultTemplateId,
  placeholder = "Describe what you want to build...",
  className = "",
  disabled = false,
}: HeroInputProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const [selectedModel, setSelectedModel] = useState(appConfig.ai.defaultModel)
  const resolvedTemplateOptions =
    templateOptions.length > 0
      ? templateOptions
      : [{ id: "react-vite", name: "React + Vite" }]
  const fallbackTemplateId =
    (defaultTemplateId &&
    resolvedTemplateOptions.some((option) => option.id === defaultTemplateId)
      ? defaultTemplateId
      : resolvedTemplateOptions[0]?.id) || "react-vite"
  const [selectedTemplate, setSelectedTemplate] = useState(fallbackTemplateId)
  const [isFocused, setIsFocused] = useState(false)

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto"
      textareaRef.current.style.height = textareaRef.current.scrollHeight + "px"
    }
  }, [value])

  useEffect(() => {
    if (
      !resolvedTemplateOptions.some((option) => option.id === selectedTemplate)
    ) {
      setSelectedTemplate(fallbackTemplateId)
    }
  }, [resolvedTemplateOptions, selectedTemplate, fallbackTemplateId])

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      if (value.trim() && !disabled) onSubmit(selectedModel, selectedTemplate)
    }
  }

  return (
    <div className={`mx-auto w-full max-w-2xl ${className}`}>
      <motion.div
        animate={{
          boxShadow: isFocused
            ? "0 0 0 1px color-mix(in oklch, var(--primary) 45%, transparent), 0 10px 30px color-mix(in oklch, var(--foreground) 6%, transparent)"
            : "0 0 0 1px var(--border), 0 6px 20px color-mix(in oklch, var(--foreground) 4%, transparent)",
        }}
        transition={{ duration: 0.2 }}
        className="relative max-h-60 overflow-y-auto border bg-card"
        style={{
          borderColor: "var(--border)",
          backdropFilter: "blur(12px)",
          backgroundColor: "color-mix(in oklch, var(--card) 95%, transparent)",
        }}
      >
        {/* Subtle top accent */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-px"
          style={{
            background:
              "linear-gradient(90deg, transparent, color-mix(in oklch, var(--primary) 45%, transparent), transparent)",
          }}
        />

        {/* Textarea row */}
        <label
          className="flex items-start gap-3 p-4"
          style={{ borderBottom: "1px solid var(--border)" }}
        >
          <motion.div
            animate={{ opacity: isFocused ? 0.9 : 0.35 }}
            transition={{ duration: 0.2 }}
          >
            <HugeiconsIcon
              icon={MagicWand01Icon}
              size={20}
              className="mt-0.5 shrink-0 text-primary"
            />
          </motion.div>
          <textarea
            ref={textareaRef}
            className="min-h-6 w-full resize-none bg-transparent text-sm leading-6 text-foreground outline-none placeholder:text-muted-foreground/70"
            style={{
              height: "auto",
              overflow: "hidden",
              fontFamily: "'DM Mono', monospace",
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
          {/* Model and starter selectors */}
          <div className="flex items-center gap-2 px-1">
            <span
              className="hidden text-[10px] text-muted-foreground uppercase sm:inline"
              style={{
                fontFamily: "'DM Mono', monospace",
                letterSpacing: "0.18em",
              }}
            >
              Model
            </span>
            <Select
              value={selectedModel}
              onValueChange={setSelectedModel}
              disabled={disabled}
            >
              <SelectTrigger
                className="h-8 w-36 border text-xs focus:ring-0 focus:ring-offset-0"
                style={{
                  background: "var(--muted)",
                  borderColor: "var(--border)",
                  color: "var(--foreground)",
                  fontFamily: "'DM Mono', monospace",
                }}
              >
                <SelectValue placeholder="Select a model" />
              </SelectTrigger>
              <SelectContent
                style={{
                  background: "var(--background)",
                  border: "1px solid var(--border)",
                }}
              >
                {appConfig.ai.availableModels.map((m) => (
                  <SelectItem
                    key={m}
                    value={m}
                    className="text-xs"
                    style={{
                      color: "var(--foreground)",
                      fontFamily: "'DM Mono', monospace",
                    }}
                  >
                    {appConfig.ai.modelDisplayNames?.[m] || m}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <span
              className="hidden text-[10px] text-muted-foreground uppercase lg:inline"
              style={{
                fontFamily: "'DM Mono', monospace",
                letterSpacing: "0.18em",
              }}
            >
              Starter
            </span>
            <Select
              value={selectedTemplate}
              onValueChange={setSelectedTemplate}
              disabled={disabled}
            >
              <SelectTrigger
                className="h-8 w-44 border text-xs focus:ring-0 focus:ring-offset-0"
                style={{
                  background: "var(--muted)",
                  borderColor: "var(--border)",
                  color: "var(--foreground)",
                  fontFamily: "'DM Mono', monospace",
                }}
              >
                <SelectValue placeholder="Select a starter" />
              </SelectTrigger>
              <SelectContent
                style={{
                  background: "var(--background)",
                  border: "1px solid var(--border)",
                }}
              >
                {resolvedTemplateOptions.map((option) => (
                  <SelectItem
                    key={option.id}
                    value={option.id}
                    className="text-xs"
                    style={{
                      color: "var(--foreground)",
                      fontFamily: "'DM Mono', monospace",
                    }}
                  >
                    {option.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Submit button */}
          <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
            <Button
              onClick={() => onSubmit(selectedModel, selectedTemplate)}
              disabled={!value.trim() || disabled}
              size="sm"
              className="gap-2 border text-xs font-semibold"
              style={{
                background:
                  value.trim() && !disabled ? "var(--primary)" : "var(--muted)",
                borderColor:
                  value.trim() && !disabled
                    ? "var(--primary)"
                    : "var(--border)",
                color:
                  value.trim() && !disabled
                    ? "var(--primary-foreground)"
                    : "var(--muted-foreground)",
                boxShadow:
                  value.trim() && !disabled
                    ? "0 8px 20px color-mix(in oklch, var(--primary) 22%, transparent)"
                    : "none",
                fontFamily: "'DM Mono', monospace",
                letterSpacing: "0.08em",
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
      <p
        className="mt-2 text-center text-[10px] text-muted-foreground uppercase"
        style={{ fontFamily: "'DM Mono', monospace", letterSpacing: "0.2em" }}
      >
        Press{" "}
        <kbd
          className="border border-border bg-muted px-1 py-0.5 text-[10px] text-foreground"
          style={{
            fontFamily: "'DM Mono', monospace",
            letterSpacing: "0.08em",
          }}
        >
          Enter
        </kbd>{" "}
        to generate ·{" "}
        <kbd
          className="border border-border bg-muted px-1 py-0.5 text-[10px] text-foreground"
          style={{
            fontFamily: "'DM Mono', monospace",
            letterSpacing: "0.08em",
          }}
        >
          Shift+Enter
        </kbd>{" "}
        for new line
      </p>
    </div>
  )
}
