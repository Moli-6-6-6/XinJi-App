/** @type {import('tailwindcss').Config} */
// 全站主色改成黑色：把 rose / red / pink 三套色板统一映射成黑灰阶，
// 这样页面里所有红色按钮、标签、图标、渐变都会变成黑色系。
// 纯黑阶：中性灰，不带蓝调（Tailwind 默认 gray-900 是 #111827，偏藏蓝）
const ink = {
  50: '#fafafa',
  100: '#f2f2f2',
  200: '#e2e2e2',
  300: '#c9c9c9',
  400: '#9a9a9a',
  500: '#6b6b6b',
  600: '#333333',
  700: '#242424',
  800: '#161616',
  900: '#0a0a0a',
  950: '#000000',
};

const mono = {
  50: '#f6f6f6',
  100: '#ededed',
  200: '#dedede',
  300: '#c2c2c2',
  400: '#8f8f8f',
  500: '#111111',
  600: '#0a0a0a',
  700: '#000000',
  800: '#000000',
  900: '#000000',
  950: '#000000',
};

export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        background: 'hsl(0 0% 100%)',
        foreground: 'hsl(222 47% 11%)',
        card: 'hsl(0 0% 100%)',
        muted: 'hsl(210 40% 96%)',
        'muted-foreground': 'hsl(215 16% 47%)',
        border: 'hsl(214 32% 91%)',
        // shadcn 组件的语义色：之前没定义，导致 Switch / Checkbox 等组件
        // 的 bg-primary、bg-input、border-input 类压根没生成，控件完全看不见
        input: 'hsl(214 32% 91%)',
        ring: 'hsl(0 0% 7%)',
        primary: 'hsl(0 0% 7%)',
        'primary-foreground': 'hsl(0 0% 100%)',
        secondary: 'hsl(210 40% 96%)',
        'secondary-foreground': 'hsl(0 0% 7%)',
        accent: 'hsl(210 40% 96%)',
        'accent-foreground': 'hsl(0 0% 7%)',
        destructive: 'hsl(0 0% 7%)',
        'destructive-foreground': 'hsl(0 0% 100%)',
        popover: 'hsl(0 0% 100%)',
        'popover-foreground': 'hsl(222 47% 11%)',
        'card-foreground': 'hsl(222 47% 11%)',
        rose: mono,
        red: mono,
        pink: mono,
        gray: ink,
      },
      fontFamily: {
        display: ['system-ui', 'sans-serif'],
      },
      keyframes: {
        rise: {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        spin: {
          from: { transform: 'rotate(0deg)' },
          to: { transform: 'rotate(360deg)' },
        },
      },
      animation: {
        rise: 'rise 0.3s ease-out both',
      },
    },
  },
  plugins: [],
};
