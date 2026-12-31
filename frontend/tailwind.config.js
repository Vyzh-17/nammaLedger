/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        accent: {
          DEFAULT: '#8B1E3F',
          hover: '#731633',
          light: '#F8EAEE',
          muted: '#B23A5D',
        },
        surface: {
          light: '#FAF8F5',
          card: '#FFFFFF',
          dark: '#141416',
          darkCard: '#1C1C20',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
