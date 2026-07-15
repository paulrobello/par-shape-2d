import { defineConfig } from 'vitest/config';
import { fileURLToPath, URL } from 'node:url';

// Minimal Vitest configuration for pure-utility characterization tests.
// Path alias mirrors tsconfig.json (`@/*` -> `./src/*`).
export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.{test,spec}.ts'],
  },
});
