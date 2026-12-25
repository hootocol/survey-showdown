/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // Served from https://hootocol.github.io/survey-showdown/ on GitHub Pages.
  base: '/survey-showdown/',
  plugins: [react()],
  test: {
    // Engine tests are pure; component tests opt in per file with a
    // `// @vitest-environment jsdom` comment.
    environment: 'node',
    setupFiles: ['./src/test/setup.ts'],
    // The console tests click through whole games, and each file's first one
    // also pays for loading the console: under a full parallel run they can
    // pass Vitest's 5 seconds while taking 1 or 2 alone.
    testTimeout: 20_000,
  },
})
