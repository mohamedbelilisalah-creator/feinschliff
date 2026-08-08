import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bench: "#EDF0F2",
        panel: "#FFFFFF",
        ink: {
          DEFAULT: "#171B21",
          soft: "#4A5361",
          faint: "#8A93A1",
        },
        signal: {
          DEFAULT: "#2C5BD9",
          soft: "#E7EDFB",
        },
        pass: {
          DEFAULT: "#177E54",
          soft: "#E2F2EB",
        },
        warn: {
          DEFAULT: "#B25E00",
          soft: "#F8ECDD",
        },
        fail: {
          DEFAULT: "#B3323A",
          soft: "#F8E4E5",
        },
        bucket: {
          unknown: "#6D4BC4",
          unknownSoft: "#EEE8FA",
          sound: "#1D6FE0",
          soundSoft: "#DFEBFC",
          reduced: "#0E7E86",
          reducedSoft: "#DFF0F1",
          speed: "#C05621",
          speedSoft: "#F9E8DE",
        },
        line: "#D7DDE3",
      },
      fontFamily: {
        ui: [
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "Roboto",
          "Helvetica Neue",
          "sans-serif",
        ],
        target: [
          "JetBrains Mono",
          "Cascadia Code",
          "ui-monospace",
          "DejaVu Sans Mono",
          "Menlo",
          "monospace",
        ],
      },
      borderRadius: {
        DEFAULT: "4px",
      },
    },
  },
  plugins: [],
};

export default config;
