import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        display: ["var(--font-space-grotesk)", "var(--font-inter)", "system-ui", "sans-serif"],
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        mono: ["var(--font-jetbrains-mono)", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      colors: {
        surface: {
          0: "#F4F6F9",
          1: "#FFFFFF",
          2: "#EDF1F6",
          3: "#E2E8F0",
        },
        signal: {
          DEFAULT: "#1E40AF",
          soft: "#1D4ED8",
          dim: "rgba(30, 64, 175, 0.09)",
        },
        gold: {
          DEFAULT: "#B45309",
        },
        border: {
          subtle: "rgba(15, 23, 42, 0.09)",
          strong: "rgba(15, 23, 42, 0.18)",
        },
      },
      boxShadow: {
        panel:
          "0 1px 2px 0 rgba(15, 23, 42, 0.04), 0 10px 28px -16px rgba(15, 23, 42, 0.12)",
        signal:
          "0 1px 2px 0 rgba(30, 64, 175, 0.2), 0 6px 18px -6px rgba(30, 64, 175, 0.38)",
      },
    },
  },
  plugins: [],
};

export default config;
