import type { Config } from 'tailwindcss';

export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Inter var"', 'Inter', 'system-ui', 'sans-serif'],
        display: ['"Cal Sans"', '"Inter var"', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      colors: {
        // Neutral scale (Linear/Vercel-inspired near-black, not pure gray)
        canvas: {
          DEFAULT: '#FAFAFA',
          dark: '#0A0A0B',
        },
        surface: {
          DEFAULT: '#FFFFFF',
          dark: '#131316',
        },
        border: {
          DEFAULT: '#E7E7E9',
          dark: '#232327',
        },
        ink: {
          50: '#F7F7F8', 100: '#EEEEF0', 200: '#D9D9DE', 300: '#B8B8C2',
          400: '#8F8F9C', 500: '#6C6C7A', 600: '#52525F', 700: '#3D3D47',
          800: '#26262C', 900: '#18181B', 950: '#0A0A0B',
        },
        // Brand: deep indigo -> violet gradient family (distinct from generic blue SaaS)
        brand: {
          50: '#F1F0FF', 100: '#E4E1FF', 200: '#C9C3FF', 300: '#A599FF',
          400: '#8171FF', 500: '#6247FF', 600: '#4F2FE6', 700: '#3F23B8',
          800: '#301A8A', 900: '#211261',
        },
        success: { 50: '#ECFDF5', 500: '#10B981', 700: '#047857' },
        warning: { 50: '#FFFBEB', 500: '#F59E0B', 700: '#B45309' },
        danger:  { 50: '#FEF2F2', 500: '#EF4444', 700: '#B91C1C' },
      },
      borderRadius: {
        xl: '0.875rem',
        '2xl': '1.25rem',
      },
      boxShadow: {
        subtle: '0 1px 2px 0 rgb(0 0 0 / 0.04)',
        card: '0 1px 3px 0 rgb(0 0 0 / 0.06), 0 1px 2px -1px rgb(0 0 0 / 0.06)',
        elevated: '0 10px 30px -10px rgb(0 0 0 / 0.15)',
        glow: '0 0 0 1px rgb(98 71 255 / 0.15), 0 4px 20px -4px rgb(98 71 255 / 0.25)',
      },
      keyframes: {
        'fade-in': { from: { opacity: '0' }, to: { opacity: '1' } },
        'slide-up': { from: { opacity: '0', transform: 'translateY(8px)' }, to: { opacity: '1', transform: 'translateY(0)' } },
        shimmer: { '0%': { backgroundPosition: '-200% 0' }, '100%': { backgroundPosition: '200% 0' } },
      },
      animation: {
        'fade-in': 'fade-in 0.2s ease-out',
        'slide-up': 'slide-up 0.25s cubic-bezier(0.16,1,0.3,1)',
        shimmer: 'shimmer 1.5s infinite linear',
      },
    },
  },
  plugins: [],
} satisfies Config;
