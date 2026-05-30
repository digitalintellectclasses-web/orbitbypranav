/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        midnight: {
          DEFAULT: '#0a0a0f',
          50: '#12121a',
          100: '#1a1a2e',
          200: '#16213e',
        },
        neon: {
          green: '#39ff14',
          blue: '#00d4ff',
          purple: '#bf40ff',
        },
        glass: {
          DEFAULT: 'rgba(255, 255, 255, 0.05)',
          border: 'rgba(255, 255, 255, 0.1)',
          hover: 'rgba(255, 255, 255, 0.1)',
        },
        status: {
          offline: '#6b7280',
          idle: '#f59e0b',
          live: '#39ff14',
          moving: '#00d4ff',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Montserrat', 'system-ui', 'sans-serif'],
      },
      backdropBlur: {
        glass: '15px',
      },
      boxShadow: {
        glow: '0 0 20px rgba(57, 255, 20, 0.3)',
        'glow-blue': '0 0 20px rgba(0, 212, 255, 0.3)',
        glass: '0 8px 32px rgba(0, 0, 0, 0.3)',
      },
      animation: {
        pulse: 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'ping-slow': 'ping 3s cubic-bezier(0, 0, 0.2, 1) infinite',
        float: 'float 6s ease-in-out infinite',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-10px)' },
        },
      },
    },
  },
  plugins: [],
};
