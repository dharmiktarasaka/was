/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#f0fdf4',
          100: '#dcfce7',
          200: '#bbf7d0',
          300: '#86efac',
          400: '#4ade80',
          500: '#22c55e',
          600: '#16a34a',
          700: '#15803d',
          800: '#166534',
          900: '#14532d',
          wa: '#25D366',
          wadark: '#128C7E',
          wateal: '#075E54'
        },
        navy: {
          800: '#0f172a',
          900: '#090d16'
        }
      }
    },
  },
  plugins: [],
}
