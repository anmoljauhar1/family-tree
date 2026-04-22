/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,jsx}",
  ],
  theme: {
    extend: {
      colors: {
        accent: {
          DEFAULT: '#aa3bff',
          bg: 'rgba(170, 59, 255, 0.1)',
          border: 'rgba(170, 59, 255, 0.5)',
        },
      },
      fontFamily: {
        sans: "system-ui, 'Segoe UI', Roboto, sans-serif",
        heading: "system-ui, 'Segoe UI', Roboto, sans-serif",
        mono: "ui-monospace, Consolas, monospace",
      },
      letterSpacing: {
        tight: '0.18px',
      },
      lineHeight: {
        relaxed: '145%',
      },
    },
  },
  plugins: [],
}
