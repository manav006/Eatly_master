export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // Brand: warm red-orange (own palette, not copied from any company).
        brand: {
          50: '#FFF4EE',
          100: '#FFE6D5',
          200: '#FFC9AD',
          300: '#FFA37A',
          400: '#F97943',
          500: '#E4571E',
          600: '#C7431A',
          700: '#A53416',
          800: '#862B17',
          900: '#6E2617',
        },
        // `eatly` kept as the app-wide alias used by existing screens.
        eatly: {
          DEFAULT: '#E4571E',
          dark: '#C7431A',
          light: '#FFF4EE',
        },
        ink: {
          50: '#F7F7F5',
          100: '#EFEFEC',
          200: '#DEDEDA',
          300: '#B9B9B2',
          400: '#8E8E86',
          500: '#6B6B64',
          600: '#4C4C47',
          700: '#363632',
          800: '#22221F',
          900: '#171716',
        },
      },
      fontFamily: {
        sans: [
          'Inter',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          'Roboto',
          'sans-serif',
        ],
      },
      borderRadius: {
        card: '16px',
        sheet: '20px',
      },
      boxShadow: {
        card: '0 1px 2px rgba(23,23,22,0.05), 0 8px 24px -12px rgba(23,23,22,0.18)',
        lift: '0 4px 8px rgba(23,23,22,0.06), 0 16px 32px -12px rgba(23,23,22,0.22)',
        pop: '0 12px 32px -8px rgba(23,23,22,0.28)',
      },
      maxWidth: {
        shell: '80rem',
      },
    },
  },
  plugins: [],
};
