// components/app/preview/BootingAnimation.tsx
import { motion } from "motion/react"

const BootingAnimation = () => (
  <div className="flex flex-col items-center justify-center gap-6">
    <div className="relative flex h-24 w-24 items-center justify-center">
      {/* Core Pulse */}
      <motion.div
        className="absolute h-6 w-6 rounded-full bg-primary"
        animate={{ scale: [1, 1.5, 1], opacity: [0.8, 1, 0.8] }}
        transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
      />
      {/* Orbiting Dashed Ring */}
      <motion.div
        className="absolute h-16 w-16 rounded-full border-2 border-dashed border-primary/50"
        animate={{ rotate: 360 }}
        transition={{ duration: 8, repeat: Infinity, ease: "linear" }}
      />
      {/* Outer Expanding Ring */}
      <motion.div
        className="absolute h-24 w-24 rounded-full border border-primary/30"
        animate={{ scale: [0.8, 1.2, 0.8], opacity: [0.2, 0.6, 0.2] }}
        transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
      />
    </div>
    <span
      className="text-sm font-medium tracking-widest uppercase"
      style={{
        color: "hsl(var(--muted-foreground))",
        fontFamily: "'DM Mono', monospace",
      }}
    >
      Booting Environment...
    </span>
  </div>
)

export default BootingAnimation
