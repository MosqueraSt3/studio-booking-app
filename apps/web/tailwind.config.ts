import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    '../../packages/ui/src/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          cream: '#EDE2CC',
          brown: '#513F32',
          black: '#000000',
          white: '#FFFFFF',
        },
      },
      fontFamily: {
        sans: ['var(--font-urbanist)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        firma: ['var(--font-sacramento)', 'cursive'],
      },
    },
  },
  plugins: [],
};

export default config;
