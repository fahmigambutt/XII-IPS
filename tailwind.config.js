/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  future: {
    hoverOnlyWhenSupported: true,
  },
  theme: {
    extend: {
      colors: {
        void: '#060204',
        obsidian: {
          deep: '#060204',
          surface: '#120408',
        },
        crimson: {
          velvet: '#5C0711',
          glow: '#9E1124',
          deep: '#2B050D',
        },
        gold: {
          champagne: '#DFC292',
          soft: '#C9A96E',
        },
        ivory: '#F4EFEA',
      },
      fontFamily: {
        monument: ['Cinzel', '"Bodoni Moda"', 'Georgia', 'serif'],
        display: ['"Bodoni Moda"', '"Cormorant Garamond"', 'Georgia', 'serif'],
        serif: ['"Cormorant Garamond"', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [],
};
