/** @type {import('tailwindcss').Config} */
const rgb = (name) => `rgb(var(${name}) / <alpha-value>)`

export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        paper: rgb('--c-paper'),
        card: rgb('--c-card'),
        sunken: rgb('--c-sunken'),
        ink: rgb('--c-ink'),
        muted: rgb('--c-muted'),
        line: rgb('--c-line'),
        coral: rgb('--c-coral'),
        coralDeep: rgb('--c-coral-deep'),
        mint: rgb('--c-mint'),
        mintDeep: rgb('--c-mint-deep'),
        mustard: rgb('--c-mustard'),
        sky: rgb('--c-sky'),
        shadow: rgb('--c-shadow'),
      },
      fontFamily: {
        rounded: [
          'ui-rounded',
          '"SF Pro Rounded"',
          '"Hiragino Maru Gothic ProN"',
          '"PingFang SC"',
          'system-ui',
          'sans-serif',
        ],
        mono: ['"SF Mono"', 'ui-monospace', 'Menlo', 'monospace'],
      },
      borderRadius: {
        blob: '30px',
      },
      keyframes: {
        pop: {
          '0%': { transform: 'scale(0.72)', opacity: '0' },
          '70%': { transform: 'scale(1.08)' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
        floaty: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-8px)' },
        },
        shake: {
          '0%, 100%': { transform: 'translateX(0)' },
          '20%': { transform: 'translateX(-6px)' },
          '40%': { transform: 'translateX(6px)' },
          '60%': { transform: 'translateX(-4px)' },
          '80%': { transform: 'translateX(4px)' },
        },
        blink: {
          '0%, 49%': { opacity: '1' },
          '50%, 100%': { opacity: '0' },
        },
        ripple: {
          '0%': { transform: 'translate(-50%, -50%) scale(0.3)', opacity: '0.9' },
          '100%': { transform: 'translate(-50%, -50%) scale(1.6)', opacity: '0' },
        },
        sheetUp: {
          '0%': { transform: 'translateY(24px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        spin: {
          to: { transform: 'rotate(360deg)' },
        },
      },
      animation: {
        pop: 'pop 260ms cubic-bezier(.2,.9,.3,1.2) both',
        floaty: 'floaty 3.4s ease-in-out infinite',
        shake: 'shake 380ms ease-in-out',
        blink: 'blink 1.1s step-end infinite',
        ripple: 'ripple 480ms ease-out forwards',
        sheetUp: 'sheetUp 260ms cubic-bezier(.2,.8,.2,1) both',
        spin: 'spin 800ms linear infinite',
      },
    },
  },
  plugins: [],
}
