import { defineConfig } from 'tsup';

export default defineConfig({
  // Object form guarantees stable output names: dist/index.* and dist/core/index.*
  entry: {
    index: 'src/index.ts',
    'core/index': 'src/core/index.ts',
  },
  format: ['esm', 'cjs'],
  target: 'es2020',
  platform: 'neutral',
  dts: true,
  sourcemap: true,
  splitting: false,
  clean: true,
  outDir: 'dist',
  external: ['react', 'react/jsx-runtime'],
});
