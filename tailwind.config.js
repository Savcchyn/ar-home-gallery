/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        gallery: {
          bg:      '#2300FB',
          surface: '#1b00d0',
          border:  '#ffffff38',
          accent:  '#ffffff',
          text:    '#ffffff',
          muted:   '#ffffff99',
        },
      },
      fontFamily: {
        sans: ['Futura', 'Century Gothic', 'Trebuchet MS', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        xl:  '14px',
        '2xl': '20px',
      },
    },
  },
  plugins: [],
}
