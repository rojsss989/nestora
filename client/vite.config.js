import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In development the React app proxies /api and /uploads to the Express server,
// so the browser sees ONE origin and the httpOnly session cookies just work.
const API = process.env.VITE_API_TARGET || 'http://localhost:4000';

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, strictPort: true, proxy: { '/api': API, '/uploads': API } },
  preview: { port: 5173, strictPort: true, proxy: { '/api': API, '/uploads': API } },
});
