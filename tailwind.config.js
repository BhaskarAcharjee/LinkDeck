const token = name => `rgb(var(--deck-${name}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        deck: {
          bg: {
            DEFAULT: token('bg'),
            card: token('card'),
            elevated: token('elevated'),
            hover: token('hover'),
            border: token('border'),
            borderLight: token('border-light')
          },
          card: token('card'),
          elevated: token('elevated'),
          hover: token('hover'),
          border: token('border'),
          borderLight: token('border-light'),
          text: {
            DEFAULT: token('text'),
            secondary: token('text-secondary'),
            muted: token('text-muted')
          },
          accent: token('accent'),
          onaccent: token('on-accent'),
          warn: token('warn'),
          danger: token('danger')
        }
      },
      fontFamily: {
        sans: ['"Instrument Sans Variable"', 'system-ui', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['ui-monospace', 'Cascadia Code', 'Consolas', 'monospace']
      }
    }
  },
  plugins: []
};
