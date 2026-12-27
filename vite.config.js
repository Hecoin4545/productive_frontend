import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'

// Tesseract requests a fixed language filename. Serve it locally in both dev and production.
const language = 'ocr/eng.traineddata.gz'
const english = () => readFileSync('node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz')
const ocr = {
  name: 'local-ocr',
  configureServer(server) {
    server.middlewares.use('/' + language, (_, res) => res.end(english()))
  },
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: language, source: english() })
  }
}

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), ocr],
  server: {
    port: 5173,
    open: true
  }
})
