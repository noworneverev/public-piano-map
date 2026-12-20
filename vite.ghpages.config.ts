import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  base: '/public-piano-map/',
  plugins: [react(), tailwindcss()],
  build: {
    outDir: 'dist-ghpages',
    emptyOutDir: true,
  },
});
