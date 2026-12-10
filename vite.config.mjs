import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

export default defineConfig({
  define: { 'process.env.NODE_ENV': '"production"' },
  plugins: [vue()],
  build: {
    outDir: 'widgets-build',
    lib: {
      entry: 'widgets/portal.js',
      name: 'PortalWidgetsBundle',
      formats: ['iife'],
      fileName: () => 'portal.js',
      cssFileName: 'portal'
    }
  }
});