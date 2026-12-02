import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: "rgb(var(--bg) / <alpha-value>)",
        surface: "rgb(var(--surface) / <alpha-value>)",
        raised: "rgb(var(--raised) / <alpha-value>)",
        line: "rgb(var(--line) / <alpha-value>)",
        ink: "rgb(var(--ink) / <alpha-value>)",
        sub: "rgb(var(--sub) / <alpha-value>)",
        red: { DEFAULT: "#ec3750", dark: "#d02a42" },
        orange: "#ff8c37",
        yellow: "#f1c40f",
        green: "#33d6a6",
        cyan: "#5bc0de",
        blue: "#338eda",
        purple: "#a633d6",
        muted: "#8492a6"
      },
      fontFamily: {
        sans: ["Phantom Sans", "ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "sans-serif"]
      },
      borderRadius: { card: "28px", ctl: "14px" },
      boxShadow: {
        card: "0 1px 0 rgb(var(--line)), 0 18px 40px -22px rgb(var(--ink) / 0.35)",
        float: "0 30px 80px -30px rgb(var(--ink) / 0.5)"
      }
    }
  },
  plugins: []
};

export default config;
