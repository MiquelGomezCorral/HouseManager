import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { env } from './server/env.ts';

export default defineConfig({
  root: 'web',
  // "@/" is the repository's root, as in tsconfig.json.
  resolve: { alias: { '@': import.meta.dirname } },
  plugins: [react(), tailwindcss()],
  build: { outDir: '../web-dist', emptyOutDir: true },
  // changeOrigin stays false: the server checks that Origin matches Host.
  // The slash matters: '/api' would also send any address that only begins so to the server.
  server: { proxy: { '/api/': { target: `http://127.0.0.1:${env.port}`, changeOrigin: false } } },
});
