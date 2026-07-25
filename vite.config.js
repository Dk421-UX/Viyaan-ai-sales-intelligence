import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  define: {
    __VIYAAN_API_BASE_URL__: JSON.stringify(process.env.VITE_API_BASE_URL || 'http://localhost:4000/api/v1')
  },
  server: {
    port: 3000,
    open: true
  }
});
