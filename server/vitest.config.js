import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globalSetup: './test/global-setup.js',
    // The first run on a machine downloads MongoDB.
    hookTimeout: 30_000,
  },
});
