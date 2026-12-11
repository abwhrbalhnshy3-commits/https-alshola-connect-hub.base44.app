/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Cairo', 'sans-serif'],
      },
      colors: {
        brand: {
          50: '#eef2ff',
          100: '#e0e7ff',
          500: '#6366f1',
          600: '#4f46e5',
          700: '#4338ca',
        },
        wa: {
          dark: '#075E54',
          teal: '#128C7E',
          green: '#25D366',
          light: '#DCF8C6',
          bubble: '#D9FDD3',
          bg: '#EFEAE2',
          panel: '#111B21',
          panel2: '#202C33',
          ink: '#E9EDEF',
        },
      },
    },
  },
  plugins: [],
};
