/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        gallery: {
          bg: '#0a0a0a',
          surface: '#141414',
          border: '#2a2a2a',
          accent: '#c8a97e',
          text: '#e8e0d5',
          muted: '#6b6460',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
