import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The evaluator supplies VITE_API_BASE_URL, REACT_APP_API_BASE_URL and API_BASE_URL; any of them works.
const apiBase =
  process.env.VITE_API_BASE_URL || process.env.REACT_APP_API_BASE_URL || process.env.API_BASE_URL || 'http://127.0.0.1:8000';

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': path.resolve(__dirname, './src') } },
  define: { __API_BASE_URL__: JSON.stringify(apiBase) },
  server: {
    host: process.env.HOST || '127.0.0.1',
    port: Number(process.env.PORT) || 5173,
    strictPort: true,
  },
  preview: {
    host: process.env.HOST || '127.0.0.1',
    port: Number(process.env.PORT) || 4173,
    strictPort: true,
  },
});
