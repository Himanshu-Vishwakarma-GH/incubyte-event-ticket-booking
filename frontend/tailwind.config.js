/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#131317",
        surface: {
          lowest: "#0e0e12",
          low: "#1b1b1f",
          DEFAULT: "#1f1f24",
          high: "#2a292e",
          highest: "#353439",
        },
        "on-surface": "#e4e1e7",
        "on-surface-variant": "#c8c4d7",
        outline: "#928ea0",
        "outline-variant": "#474554",
        primary: "#c3c0ff",
        "primary-container": "#4f46e5",
        secondary: "#ddb7ff",
        error: "#ffb4ab",
        success: "#10b981",
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        headline: ["'Plus Jakarta Sans'", "Inter", "sans-serif"],
        mono: ["'Space Grotesk'", "monospace"],
      },
    },
  },
  plugins: [],
};
