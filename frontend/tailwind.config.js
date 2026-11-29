/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#063C32',
          light: '#0B5D4D',
          dark: '#042820',
        },
        emergency: '#E53935',
        success: '#16845B',
        tint: '#EAF3EF',
        bg: '#F7FAF8',
        muted: '#5B776F',
        border: '#E3ECE8',
        text: {
          DEFAULT: '#16332E',
          muted: '#5B776F',
        },
      },
      fontFamily: {
        heading: ['Manrope', 'sans-serif'],
        body: ['Inter', 'sans-serif'],
      },
      animation: {
        'sos-ring': 'sos-ring 1.5s ease-out infinite',
        'sos-pulse': 'sos-pulse 2s ease-in-out infinite',
        'fade-in': 'fade-in 0.3s ease-out',
        'slide-up': 'slide-up 0.4s ease-out',
      },
      keyframes: {
        'sos-ring': {
          '0%': { transform: 'scale(1)', opacity: '0.8' },
          '100%': { transform: 'scale(2)', opacity: '0' },
        },
        'sos-pulse': {
          '0%, 100%': { boxShadow: '0 0 0 0 rgba(229, 57, 53, 0.4)' },
          '50%': { boxShadow: '0 0 0 20px rgba(229, 57, 53, 0)' },
        },
        'fade-in': {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        'slide-up': {
          from: { transform: 'translateY(16px)', opacity: '0' },
          to: { transform: 'translateY(0)', opacity: '1' },
        },
      },
    },
  },
  plugins: [],
};
