import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  base: process.env.VITE_BASE_PATH || '/',
  plugins: [react(), tailwindcss()],
  build: {
    target: 'es2022',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom', 'react-router-dom'],
          'vendor-table': ['@tanstack/react-table', '@tanstack/react-virtual'],
          'vendor-charts-tv': ['lightweight-charts'],
          'vendor-charts-ec': ['echarts'],
          'vendor-motion': ['motion'],
        },
      },
    },
  },
});
