import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' keeps the build repo-name independent on GitHub Pages project sites.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { target: 'es2022' },
});
