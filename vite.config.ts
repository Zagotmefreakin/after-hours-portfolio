import { defineConfig } from 'vite';
import { prerenderRoutes } from './scripts/prerender.ts';

export default defineConfig({
  build: { target: 'es2022', chunkSizeWarningLimit: 800 },
  plugins: [prerenderRoutes()],
});
