/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./components/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        gold: '#FFD700',
        cyan: {
          DEFAULT: '#00fbff',
          glow: '#00fbff',
          dark: '#00a8ab',
        },
        dark: {
          bg: '#0a0e14',
          card: '#161d26',
          border: '#1f2937',
        }
      },
      dropShadow: {
        'cyan': '0 0 8px rgba(0, 251, 255, 0.8)',
        'cyan-lg': '0 0 15px rgba(0, 251, 255, 0.6)',
      }
    },
  },
  plugins: [],
}
