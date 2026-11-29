/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        void: '#050304',
        crimson: {
          velvet: '#5C0711',
          glow: '#9E1124',
          deep: '#2A070D',
        },
        gold: {
          champagne: '#D6B98C',
          soft: '#B89B6E',
        },
        ivory: '#F4EFEA',
      },
      fontFamily: {
        display: ['Cinzel', 'Georgia', 'serif'],
        serif: ['"Cormorant Garamond"', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
