/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        deck: {
          bg: {
            DEFAULT: 'rgb(var(--deck-bg) / <alpha-value>)',
            card: 'rgb(var(--deck-card) / <alpha-value>)',
            elevated: 'rgb(var(--deck-elevated) / <alpha-value>)',
            hover: 'rgb(var(--deck-hover) / <alpha-value>)',
            border: 'rgb(var(--deck-border) / <alpha-value>)',
            borderLight: 'rgb(var(--deck-border-light) / <alpha-value>)'
          },
          card: 'rgb(var(--deck-card) / <alpha-value>)',
          elevated: 'rgb(var(--deck-elevated) / <alpha-value>)',
          hover: 'rgb(var(--deck-hover) / <alpha-value>)',
          border: 'rgb(var(--deck-border) / <alpha-value>)',
          text: {
            DEFAULT: 'rgb(var(--deck-text) / <alpha-value>)',
            secondary: 'rgb(var(--deck-text-secondary) / <alpha-value>)',
            muted: 'rgb(var(--deck-text-muted) / <alpha-value>)'
          },
          accent: {
            DEFAULT: 'rgb(var(--deck-accent) / <alpha-value>)'
          },
          cyan: {
            DEFAULT: '#06B6D4',
            glow: 'rgba(6, 182, 212, 0.25)',
            dim: '#0891B2'
          },
          violet: {
            DEFAULT: '#8B5CF6',
            glow: 'rgba(139, 92, 246, 0.25)',
            dim: '#7C3AED'
          },
          amber: {
            DEFAULT: '#F59E0B',
            dim: '#D97706'
          },
          emerald: {
            DEFAULT: '#10B981',
            dim: '#059669'
          }
        }
      },
      fontFamily: {
        sans: [
          'Inter',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'sans-serif'
        ],
        mono: [
          'JetBrains Mono',
          'Fira Code',
          'Cascadia Code',
          'Consolas',
          'monospace'
        ]
      },
      boxShadow: {
        'glow-cyan': '0 0 20px -3px rgba(6, 182, 212, 0.35)',
        'glow-violet': '0 0 20px -3px rgba(139, 92, 246, 0.35)',
        'card': '0 4px 20px -2px rgba(0, 0, 0, 0.4)',
        'card-hover': '0 8px 30px -4px rgba(0, 0, 0, 0.6)'
      }
    },
  },
  plugins: [],
}
