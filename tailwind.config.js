/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Source Sans 3"', '"Noto Sans Devanagari"', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'monospace'],
      },
      colors: {
        paper: '#f3f4f6',
        ink: {
          50: '#f7f6f3',
          100: '#ece9e2',
          200: '#d8d3c8',
          300: '#b8b0a2',
          400: '#8d8578',
          500: '#6b6459',
          600: '#4e4941',
          700: '#39362f',
          800: '#26241f',
          900: '#161512',
        },
        pooja: {
          50: '#fff7ed',
          100: '#ffedd5',
          200: '#fed7aa',
          300: '#fdba74',
          400: '#fb923c',
          500: '#f97316',
          600: '#ea580c',
          700: '#c2410c',
          800: '#9a3412',
        },
        forest: {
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
        },
        dairy: {
          50: '#f0f9ff',
          100: '#e0f2fe',
          200: '#bae6fd',
          500: '#0284c7',
          600: '#0369a1',
          700: '#075985',
        },
        morning: {
          light: '#fffbeb',
          badge: '#fef3c7',
          text: '#b45309',
          border: '#fde68a',
          solid: '#d97706',
        },
        evening: {
          light: '#eff6ff',
          badge: '#dbeafe',
          text: '#1d4ed8',
          border: '#bfdbfe',
          solid: '#2563eb',
        }
      },
      boxShadow: {
        panel: '0 1px 2px rgba(22, 21, 18, 0.04), 0 10px 24px -16px rgba(22, 21, 18, 0.18)',
      },
    },
  },
  plugins: [],
}
