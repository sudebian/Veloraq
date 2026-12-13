import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
export default defineConfig({
  plugins: [react(), tailwindcss()],
  worker: { format: 'es' },
  clearScreen: false,
  server: { port: 1420, strictPort: true },
  test: { include: ['tests/**/*.test.ts'], environment: 'node' },
  build: { chunkSizeWarningLimit: 1100 },
});
