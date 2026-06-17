import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  base: '/intern-rotation-scheduler/',
  plugins: [react()],
});
