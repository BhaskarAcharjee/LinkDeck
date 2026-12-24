import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { previewPlugin } from './server/previewPlugin.ts'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), previewPlugin()],
})
