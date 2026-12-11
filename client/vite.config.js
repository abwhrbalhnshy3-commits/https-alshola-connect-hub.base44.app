import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    // هدف بناء متوافق مع متصفحات أندرويد القديمة (Android 6+)
    target: 'es2015',
    cssTarget: 'chrome61',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
        },
      },
    },
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
    allowedHosts: true,
    proxy: {
      '/api': {
        target: 'http://server:4000',
        changeOrigin: true,
      },
    },
  },
});
