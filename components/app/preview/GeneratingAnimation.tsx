// components/app/preview/GeneratingAnimation.tsx
import { motion } from "motion/react"

const GeneratingAnimation = () => (
  <div className="flex flex-col items-center justify-center gap-8">
    <div className="flex items-center gap-2">
      {[0, 1, 2, 3].map((i) => (
        <motion.div
          key={i}
          className="h-10 w-2.5 rounded-full bg-primary"
          animate={{ scaleY: [0.3, 1, 0.3], opacity: [0.4, 1, 0.4] }}
          transition={{
            duration: 1,
            repeat: Infinity,
            ease: "easeInOut",
            delay: i * 0.15, // Staggered delay creates the "wave" effect
          }}
        />
      ))}
    </div>
    <span
      className="text-sm font-medium tracking-widest uppercase"
      style={{
        color: "hsl(var(--muted-foreground))",
        fontFamily: "'DM Mono', monospace",
      }}
    >
      Compiling Changes...
    </span>
  </div>
)

export default GeneratingAnimation
