import { motion } from "motion/react"

const GeneratingAnimation = () => (
  <div className="flex flex-col items-center justify-center gap-8">
    <div className="flex items-center gap-2">
      {[0, 1, 2, 3].map((i) => (
        <motion.div
          key={i}
          className="h-10 w-2.5 rounded-full bg-indigo-500"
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
    <span className="text-sm font-medium tracking-widest text-gray-500 uppercase">
      Compiling Changes...
    </span>
  </div>
)

export default GeneratingAnimation
