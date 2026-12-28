import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      // Always serve the library sources — library edits apply live,
      // without rebuilding the package.
      'react-stream-blocks': fileURLToPath(
        new URL('../src/index.ts', import.meta.url),
      ),
    },
  },
  server: {
    fs: {
      // ../src lives outside the playground root — allow vite to serve it.
      allow: [fileURLToPath(new URL('..', import.meta.url))],
    },
  },
});
