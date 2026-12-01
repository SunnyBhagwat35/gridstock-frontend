import animate from 'tailwindcss-animate';

/** @type {import('tailwindcss').Config} */
const c =(v) => `hsl(var(${v}) / <alpha-value>)`;

export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        border: c('--border'), input: c('--input'), ring: c('--ring'),
        background: c('--background'), foreground: c('--foreground'),
        primary: { DEFAULT: c('--primary'), foreground: c('--primary-foreground') },
        secondary: { DEFAULT: c('--secondary'), foreground: c('--secondary-foreground') },
        destructive: { DEFAULT: c('--destructive'), foreground: c('--destructive-foreground') },
        muted: { DEFAULT: c('--muted'), foreground: c('--muted-foreground') },
        accent: { DEFAULT: c('--accent'), foreground: c('--accent-foreground') },
        popover: { DEFAULT: c('--card'), foreground: c('--card-foreground') },
        card: { DEFAULT: c('--card'), foreground: c('--card-foreground') },
        signal: { DEFAULT: c('--signal'), foreground: c('--signal-foreground') },
        free: { DEFAULT: c('--free'), soft: c('--free-soft'), fg: c('--free-fg') },
        occ: { DEFAULT: c('--occ'), soft: c('--occ-soft'), fg: c('--occ-fg') },
        warn: { DEFAULT: c('--warn'), soft: c('--warn-soft'), fg: c('--warn-fg') },
        info: { DEFAULT: c('--info'), soft: c('--info-soft'), fg: c('--info-fg') },
        side: { DEFAULT: c('--sidebar'), foreground: c('--sidebar-foreground'), muted: c('--sidebar-muted'), border: c('--sidebar-border'), hover: c('--sidebar-hover') },
      },
      borderRadius: { lg: 'var(--radius)', md: 'calc(var(--radius) - 2px)', sm: 'calc(var(--radius) - 4px)' },
      fontFamily: {
        sans: ['"IBM Plex Sans"', 'ui-sans-serif', 'system-ui', 'Segoe UI', 'sans-serif'],
        display: ['"Barlow Condensed"', '"Arial Narrow"', 'ui-sans-serif', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'Consolas', 'monospace'],
      },
      keyframes: {
        enter: { from: { opacity: '0', transform: 'translateY(8px)' }, to: { opacity: '1', transform: 'none' } },
        flash: { '0%,100%': { boxShadow: '0 0 0 0 hsl(var(--signal) / 0)' }, '35%': { boxShadow: '0 0 0 4px hsl(var(--signal) / .95)' } },
      },
      animation: {
        enter: 'enter .3s ease-out both',
        flash: 'flash 1s ease-in-out 2',
      },
    },
  },
  plugins: [animate],
};
