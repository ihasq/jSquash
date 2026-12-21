import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  optimizeDeps: {
    exclude: [
      '@jsquash/avif', '@jsquash/jpeg', '@jsquash/png', '@jsquash/webp',
      '@jsquash/oxipng', '@jsquash/qoi',
    ],
  },
  worker: {
    format: 'es',
  },
  server: {
    port: 5174,
  },
})
