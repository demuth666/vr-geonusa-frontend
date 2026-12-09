/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
  },
  server: {
    host: true,
    port: 5173,
    allowedHosts: true,
    proxy: {
      // Backend Laravel diasumsikan jalan di :8000 saat dev dengan mode "real".
      // Saat VITE_API_MODE=mock (default), proxy ini tidak terpakai sama
      // sekali karena fetch tidak pernah keluar — lihat src/api/client.ts.
      '/api/v1': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
      '/sanctum': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
      '/storage': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
      '/images': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
      // Proxy MinIO lokal agar klien eksternal (via ngrok) bisa memuat foto
      // panorama & cover lewat origin yang sama tanpa akses ke 127.0.0.1:9000.
      '/vr-geonusa-dev': {
        target: 'http://127.0.0.1:9000',
        changeOrigin: true,
      },
    },
  },
});
