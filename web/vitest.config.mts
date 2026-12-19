import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  test: {
    environment: 'node',
  },
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
      // `server-only` throws outside a React server build; tests run the server code directly.
      'server-only': path.resolve(import.meta.dirname, './src/test/empty.ts'),
    },
  },
});
