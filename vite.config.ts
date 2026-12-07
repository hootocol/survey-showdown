import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // Served from https://hootocol.github.io/survey-showdown/ on GitHub Pages.
  base: '/survey-showdown/',
  plugins: [react()],
})
