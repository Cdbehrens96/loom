import { localQuiltApi } from './src/server/quiltApi.ts';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react(), localQuiltApi()],
});
