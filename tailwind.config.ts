import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      boxShadow: {
        glow: "0 0 32px rgba(124, 92, 255, 0.55)",
      },
    },
  },
  plugins: [],
};

export default config;
