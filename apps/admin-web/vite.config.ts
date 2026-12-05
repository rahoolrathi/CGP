import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', 'VITE_');
  // `vite build --mode demo`: a client demo that runs on sample data with no backend (src/demo).
  const demo = mode === 'demo';

  return {
    plugins: [react()],
    base: demo ? './' : '/',
    define: demo ? { 'import.meta.env.VITE_DEMO': JSON.stringify('1') } : {},
    server: {
      port: 5173,
      proxy: {
        '/api': { target: env.VITE_DEV_API_TARGET ?? 'http://localhost:5080', changeOrigin: true },
      },
    },
    build: {
      sourcemap: false,
      outDir: demo ? 'dist-demo' : 'dist',
    },
  };
});
