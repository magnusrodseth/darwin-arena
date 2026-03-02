import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tsConfigPaths from 'vite-tsconfig-paths';

export default defineConfig({
  server: {
    port: 5173,
  },
  ssr: {
    // pixi-viewport is CJS — force Vite to bundle it so named exports work
    noExternal: ['pixi-viewport', 'pixi.js'],
  },
  optimizeDeps: {
    include: ['pixi-viewport', 'pixi.js'],
  },
  plugins: [
    tsConfigPaths({
      projects: ['./tsconfig.json'],
    }),
    tailwindcss(),
    tanstackStart(),
    react(),
  ],
});
