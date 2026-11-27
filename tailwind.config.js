/** Cấu hình Tailwind – giữ đúng theme của file thiết kế gốc (phat_dat.html). */
export default {
  content: ['./index.html', './src/**/*.js'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      colors: {
        brand: {
          blue: '#0077FF',
          blueDark: '#005ED1',
          blueLight: '#EBF4FF',
          emerald: '#10B981',
          amber: '#F59E0B',
          bg: '#F4F7FA',
        },
      },
      boxShadow: {
        bento: '0 4px 24px -4px rgba(15, 23, 42, 0.04), 0 1px 2px rgba(15, 23, 42, 0.02)',
        float: '0 12px 32px -6px rgba(15, 23, 42, 0.08), 0 4px 12px -2px rgba(0, 119, 255, 0.06)',
        pill: '0 6px 16px -2px rgba(0, 119, 255, 0.28)',
      },
    },
  },
  plugins: [],
};
