export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          950: '#070C10',
          900: '#0B1218',
          850: '#0F171D',
          800: '#16212A',
          700: '#1F2D38',
        },
        qurb: {
          DEFAULT: '#2DD4BF',
          deep: '#0F766E',
          soft: '#5EEAD4',
        },
      },
      fontFamily: {
        sans: ['Tajawal', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        glow: '0 18px 50px -18px rgba(45, 212, 191, 0.55)',
      },
    },
  },
  plugins: [],
};
