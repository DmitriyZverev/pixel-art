import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  // Relative asset paths: GitHub Pages serves the app from /pixel-art/, not the root.
  base: './',
  plugins: [react()],
  server: {
    port: 3000,
  },
});
