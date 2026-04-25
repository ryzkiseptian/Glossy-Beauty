/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#f8f2f3',
          100: '#f1e4e7',
          200: '#e5ccd2',
          300: '#d3a4af',
          400: '#bf7387',
          500: '#b4546c',
          600: '#9f465d',
          700: '#85384d',
        },
        ink: {
          900: '#2b2527',
          800: '#453b3f',
          700: '#5e5358',
          600: '#756a6f',
          500: '#8f8488',
        },
        surface: {
          0: '#ffffff',
          50: '#fcf8f7',
          100: '#f3ecea',
          200: '#d9c8c5',
        },
        success: {
          50: '#ecfdf3',
          100: '#d1fae5',
          500: '#21a179',
          600: '#17795a',
        },
        danger: {
          50: '#fff1f1',
          100: '#ffdede',
          500: '#df5d73',
          600: '#c13d55',
        },
      },
      fontFamily: {
        sans: ['DM Sans', 'sans-serif'],
        display: ['Playfair Display', 'serif'],
      },
      maxWidth: {
        app: '80rem',
      },
      boxShadow: {
        soft: '0 14px 34px rgba(43, 37, 39, 0.06)',
        card: '0 24px 60px rgba(73, 56, 62, 0.08)',
        elevated: '0 30px 90px rgba(73, 56, 62, 0.14)',
      },
      borderRadius: {
        panel: '2rem',
        card: '1.75rem',
      },
    },
  },
}
