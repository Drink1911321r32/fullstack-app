/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontSize: {
        '2xs': ['0.625rem', { lineHeight: '0.875rem' }],
        '3xs': ['0.5rem', { lineHeight: '0.75rem' }],
      },
      fontWeight: {
        'extra-bold': '800',
        'ultra-bold': '900',
      },
    },
  },
  plugins: [
    // Plugin สำหรับความคมชัด
    function({ addUtilities }) {
      const sharpnessUtilities = {
        '.text-sharp': {
          '-webkit-font-smoothing': 'antialiased',
          '-moz-osx-font-smoothing': 'grayscale',
          'text-rendering': 'optimizeLegibility',
        },
        '.text-ultra-sharp': {
          '-webkit-font-smoothing': 'antialiased',
          '-moz-osx-font-smoothing': 'grayscale',
          'text-rendering': 'optimizeLegibility',
          'font-weight': '600',
        },
        '.image-sharp': {
          'image-rendering': '-webkit-optimize-contrast',
          'image-rendering': 'crisp-edges',
          'image-rendering': 'high-quality',
          '-ms-interpolation-mode': 'bicubic',
        },
        '.image-ultra-sharp': {
          'image-rendering': '-webkit-optimize-contrast',
          'image-rendering': 'crisp-edges',
          'image-rendering': 'high-quality',
          '-ms-interpolation-mode': 'bicubic',
          'transform': 'translateZ(0)',
          '-webkit-backface-visibility': 'hidden',
          'backface-visibility': 'hidden',
        },
      }
      addUtilities(sharpnessUtilities)
    },
  ],
}