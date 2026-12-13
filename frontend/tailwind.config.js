/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        canvas: "#0A0908",
        panel: "#12100E",
        raised: "#181512",
        ivory: "#F2EDE4",
        taupe: "#A79E8F",
        hairline: "#2A2620",
        amber: "#E4572E",
        gold: "#C9A227",
      },
      fontFamily: {
        serif: ["Fraunces", "Georgia", "serif"],
        sans: ["'Inter Tight'", "system-ui", "sans-serif"],
        mono: ["'Space Grotesk'", "monospace"],
      },
    },
  },
  plugins: [],
};
