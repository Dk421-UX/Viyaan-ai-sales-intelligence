import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  // Load env file based on `mode` in the current working directory.
  // Vite automatically loads .env, .env.local, .env.[mode], .env.[mode].local
  const env = loadEnv(mode, process.cwd(), '');

  return {
    plugins: [react()],
    server: {
      port: 3000,
      open: true
    },
    // Expose VITE_ prefixed variables to the browser bundle.
    // No define override needed — Vite automatically exposes import.meta.env.VITE_*
    // This block is intentionally left without __VIYAAN_API_BASE_URL__ to avoid
    // baking a hardcoded localhost URL into the production bundle.
  };
});
