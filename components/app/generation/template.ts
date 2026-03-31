// components/app/generation/template.ts
export const reactViteTemplate = {
  "package.json": JSON.stringify(
    {
      name: "vite-react-app",
      type: "module",
      scripts: {
        dev: "vite",
        build: "vite build",
        preview: "vite preview",
      },
      dependencies: {
        "framer-motion": "^11.0.0",
        react: "^18.2.0",
        "react-dom": "^18.2.0",
      },
      devDependencies: {
        "@vitejs/plugin-react": "^4.2.1",
        autoprefixer: "^10.4.19",
        postcss: "^8.4.38",
        tailwindcss: "^3.4.3",
        vite: "^5.0.12",
      },
    },
    null,
    2
  ),

  "vite.config.js": `import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: { host: '0.0.0.0' },
})`,

  "tailwind.config.js": `/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      keyframes: {
        blink: {
          "0%, 100%": { opacity: "1" },
          "50%":       { opacity: "0" },
        },
        "pulse-glow": {
          "0%, 100%": { boxShadow: "0 0 0 0 rgba(245,158,11,0.08)" },
          "50%":       { boxShadow: "0 0 28px 8px rgba(245,158,11,0.12)" },
        },
        "spin-slow": {
          from: { transform: "rotate(0deg)" },
          to:   { transform: "rotate(360deg)" },
        },
        "grid-drift": {
          "0%":   { transform: "translate(0, 0)" },
          "100%": { transform: "translate(40px, 40px)" },
        },
      },
      animation: {
        blink:        "blink 1s step-end infinite",
        "pulse-glow": "pulse-glow 3s ease-in-out infinite",
        "spin-slow":  "spin-slow 4s linear infinite",
        "grid-drift": "grid-drift 20s linear infinite",
      },
    },
  },
  plugins: [],
}`,

  "postcss.config.js": `export default {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
}`,

  "index.html": `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Let's Create</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.jsx"></script>
  </body>
</html>`,

  "src/main.jsx": `import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)`,

  "src/index.css": `/* ─── Fonts ──────────────────────────────────────────────────── */
@import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=JetBrains+Mono:wght@300;400;500&display=swap');
@tailwind base;
@tailwind components;
@tailwind utilities;



/* ─── Design tokens ──────────────────────────────────────────── */
:root {
  --bg:          #0b0b0d;
  --surface:     #111114;
  --surface-2:   #18181c;
  --border:      rgba(255, 255, 255, 0.06);
  --border-2:    rgba(255, 255, 255, 0.10);
  --accent:      #f59e0b;
  --accent-dim:  rgba(245, 158, 11, 0.12);
  --text:        #e2e2e4;
  --text-muted:  #52525b;
  --text-faint:  #27272a;
}

/* ─── Base reset ─────────────────────────────────────────────── */
@layer base {
  *, *::before, *::after {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
  }

  html, body, #root {
    height: 100%;
    width: 100%;
  }

  body {
    background-color: var(--bg);
    color: var(--text);
    font-family: 'Syne', sans-serif;
    -webkit-font-smoothing: antialiased;
    overflow-x: hidden;
  }

  /* Scrollbar */
  ::-webkit-scrollbar              { width: 5px; }
  ::-webkit-scrollbar-track        { background: var(--bg); }
  ::-webkit-scrollbar-thumb        { background: var(--border-2); border-radius: 3px; }
  ::-webkit-scrollbar-thumb:hover  { background: var(--text-muted); }

  /* Selection */
  ::selection { background: var(--accent-dim); color: var(--accent); }
}

/* ─── Custom utilities ───────────────────────────────────────── */
@layer utilities {
  /* Font families */
  .font-display { font-family: 'Syne', sans-serif; }
  .font-code    { font-family: 'JetBrains Mono', monospace; }

  /* Color shorthands from tokens */
  .bg-surface          { background-color: var(--surface); }
  .bg-surface-2        { background-color: var(--surface-2); }
  .bg-accent           { background-color: var(--accent); }
  .bg-accent-dim       { background-color: var(--accent-dim); }
  .text-accent         { color: var(--accent); }
  .text-faint          { color: var(--text-faint); }
  .border-token        { border-color: var(--border); }
  .border-token-2      { border-color: var(--border-2); }

  /* Grid bg pattern */
  .bg-grid {
    background-image:
      linear-gradient(var(--border) 1px, transparent 1px),
      linear-gradient(90deg, var(--border) 1px, transparent 1px);
    background-size: 40px 40px;
  }
}`,

  "src/App.jsx": `import { motion } from 'framer-motion'

/* ─── Animation variants ─────────────────────────────────────── */
const container = {
  hidden: {},
  show: { transition: { staggerChildren: 0.1, delayChildren: 0.15 } },
}

const fadeUp = {
  hidden: { opacity: 0, y: 18 },
  show:   { opacity: 1, y: 0, transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] } },
}

const fadeIn = {
  hidden: { opacity: 0 },
  show:   { opacity: 1, transition: { duration: 0.6, ease: 'easeOut' } },
}

/* ─── Sub-components ─────────────────────────────────────────── */
function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <div className="w-7 h-7 rounded-[7px] bg-accent flex items-center justify-center animate-pulse-glow">
        <div className="w-2.5 h-2.5 rounded-sm bg-[#0b0b0d]" />
      </div>
      <span className="font-display font-bold text-[15px] text-[#e2e2e4] tracking-tight">
        Let's Create
      </span>
    </div>
  )
}

function StatusPill() {
  return (
    <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-token bg-surface font-code text-[11px] text-[#52525b] tracking-wide">
      <span className="w-1.5 h-1.5 rounded-full bg-accent animate-blink" />
      ready
    </div>
  )
}

function CornerBrackets({ children }) {
  return (
    <div className="relative inline-block px-10 py-8">
      <span className="absolute top-0 left-0 w-4 h-4 border-t border-l border-token-2" />
      <span className="absolute top-0 right-0 w-4 h-4 border-t border-r border-token-2" />
      <span className="absolute bottom-0 left-0 w-4 h-4 border-b border-l border-token-2" />
      <span className="absolute bottom-0 right-0 w-4 h-4 border-b border-r border-token-2" />
      {children}
    </div>
  )
}

function Cursor() {
  return (
    <span className="inline-block w-[3px] h-[0.85em] bg-accent rounded-sm align-middle ml-1 animate-blink" />
  )
}

function DecorativeSpinner() {
  return (
    <div className="fixed bottom-16 right-7 w-10 h-10 opacity-[0.12] pointer-events-none z-0">
      <div className="w-full h-full rounded-full border border-[#52525b] border-t-[#f59e0b] animate-spin-slow" />
    </div>
  )
}

/* ─── App ────────────────────────────────────────────────────── */
export default function App() {
  return (
    <div className="min-h-screen flex flex-col relative overflow-hidden">

      {/* Animated grid background */}
      <motion.div
        variants={fadeIn}
        initial="hidden"
        animate="show"
        className="bg-grid fixed inset-0 z-0 pointer-events-none animate-grid-drift"
      />

      {/* Ambient glow */}
      <div className="fixed top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[400px] rounded-full blur-3xl z-0 pointer-events-none bg-[radial-gradient(ellipse,rgba(245,158,11,0.07)_0%,transparent_70%)]" />

      {/* ── Header ── */}
      <motion.header
        variants={fadeIn}
        initial="hidden"
        animate="show"
        className="relative z-10 flex items-center justify-between px-7 py-5 border-b border-token"
      >
        <Logo />
        <StatusPill />
      </motion.header>

      {/* ── Main ── */}
      <main className="flex-1 flex items-center justify-center px-6 py-16 relative z-10">
        <motion.div
          className="text-center max-w-lg"
          variants={container}
          initial="hidden"
          animate="show"
        >
          {/* Badge */}
          <motion.div
            variants={fadeUp}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-[rgba(245,158,11,0.25)] bg-accent-dim font-code text-[11px] text-accent tracking-widest uppercase mb-7"
          >
            ✦ new project
          </motion.div>

          {/* Headline */}
          <motion.h1
            variants={fadeUp}
            className="font-display font-extrabold leading-[1.1] tracking-[-0.03em] text-[#e2e2e4] mb-5 text-[clamp(36px,6vw,56px)]"
          >
            Start building
            <Cursor />
          </motion.h1>

          {/* Subline */}
          <motion.p
            variants={fadeUp}
            className="font-code text-[13px] text-[#52525b] leading-relaxed tracking-[0.01em] mb-10"
          >
            Describe what you want to create.<br />
            Your AI will handle the rest.
          </motion.p>

          {/* Bracket placeholder */}
          <motion.div variants={fadeUp}>
            <CornerBrackets>
              <span className="font-code text-[12px] text-faint tracking-[0.04em]">
                // your app goes here
              </span>
            </CornerBrackets>
          </motion.div>
        </motion.div>
      </main>

      {/* ── Footer ── */}
      <motion.footer
        variants={fadeIn}
        initial="hidden"
        animate="show"
        className="relative z-10 flex items-center justify-between px-7 py-4 border-t border-token"
      >
        <span className="font-code text-[11px] text-faint tracking-[0.04em]">src/App.jsx</span>
        <span className="font-code text-[11px] text-faint tracking-[0.04em]">react + vite</span>
      </motion.footer>

      {/* Decorative */}
      <DecorativeSpinner />
    </div>
  )
}`,
}
