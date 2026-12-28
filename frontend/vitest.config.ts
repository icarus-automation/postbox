import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/test/setup.ts',
    // The tests check dates as text, so every machine reads them in one time zone.
    env: { TZ: 'UTC', DEBUG_PRINT_LIMIT: '0', VITE_API_BASE_URL: 'http://api.test/api/v1' },
  },
})
