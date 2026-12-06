import type { Config } from "tailwindcss";

// Colors resolve to the per-theme CSS variables in app/globals.css.
const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: "var(--bg)",
        surface: "var(--sf)",
        ink: "var(--tx)",
        muted: "var(--mu)",
        line: "var(--ln)",
        accent: "var(--ac)",
        accent2: "var(--ac2)",
      },
    },
  },
  plugins: [],
};
export default config;
