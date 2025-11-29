import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    // Derleme çıktısının atılacağı klasör (varsayılan: dist)
    outDir: 'builds',
    // Klasörün her derlemede temizlenmesini sağlar
    emptyOutDir: true,
  },
  server: {
    port: 3000,
  }
});