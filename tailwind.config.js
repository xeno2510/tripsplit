/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        alabaster: '#FAF8F4',
        linen: '#F3EFE7',
        sandstone: '#E8E3D9',
        sanddark: '#D6CFC2',
        ink: '#181715',
        slatewarm: '#4D4843',
        stonewarm: '#5E5852',
        terra: {
          50: '#FDF3EE',
          100: '#FAE3D7',
          200: '#F4C3AB',
          500: '#D96B42',
          600: '#C85A32',
          700: '#A84623',
          800: '#87381C',
        },
        tealdeep: {
          50: '#ECFDF9',
          100: '#D0F7EE',
          600: '#0F766E',
          700: '#115E59',
        },
      },
      fontFamily: {
        display: ['"Fraunces"', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(24, 23, 21, 0.04), 0 4px 16px -4px rgba(24, 23, 21, 0.05)',
        elevated: '0 12px 32px -8px rgba(24, 23, 21, 0.12), 0 2px 6px rgba(24, 23, 21, 0.04)',
      },
    },
  },
  plugins: [],
};
