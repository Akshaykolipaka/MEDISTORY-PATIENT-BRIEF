import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react()],
  publicDir: mode === 'atlas-dev' ? 'node_modules/.cache/anatomy-studio/public' : 'public',
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true,
  },
  worker: {
    format: 'es',
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
}));
