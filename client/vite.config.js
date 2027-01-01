import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

export default defineConfig(({ mode }) => {
  const { VITE_API_URL } = loadEnv(mode, import.meta.dirname, 'VITE_');
  // Stop here instead of publishing a site that cannot find its API. Inside the Android app, the app
  // sends the requests.
  if (!['test', 'app'].includes(mode) && !URL.canParse(VITE_API_URL ?? '')) {
    throw new Error('VITE_API_URL must be a full URL. Copy .env.example to .env, or set it on your host.');
  }

  return {
    plugins: [react(), tailwindcss()],
    server: { port: 5173, strictPort: true },
    test: {
      environment: 'jsdom',
      env: { VITE_API_URL: 'http://api.test', VITE_GOOGLE_CLIENT_ID: 'test-client-id' },
      restoreMocks: true,
      unstubGlobals: true,
    },
  };
});
