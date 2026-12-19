import process from 'node:process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'


// Writes dist/sw.js from src/service-worker.js with the list of build files to keep on the
// device. Its content changes with every build, so browsers pick up the new version.
const serviceWorker = () => ({
  name: 'redirection-service-worker',
  apply: 'build',
  generateBundle(_options, bundle) {
    const assets = Object.keys(bundle).filter((f) => f.startsWith('assets/')).sort().map((f) => `/${f}`)
    const version = createHash('sha1').update(assets.join('|')).digest('hex').slice(0, 12)
    const source = readFileSync('src/service-worker.js', 'utf8')
      .replace('"__VERSION__"', JSON.stringify(version))
      .replace('const ASSETS = __ASSETS__;', `const ASSETS = ${JSON.stringify(assets)};`)
    this.emitFile({ type: 'asset', fileName: 'sw.js', source })
  },
})

// https://vite.dev/config/
export default defineConfig({
  plugins: [tailwindcss(), react(), serviceWorker()],
  base: "/",
  build: {
    // three.js is two thirds of the script: in its own file it stays cached in visitors'
    // browsers across site updates, which only change the small app file.
    chunkSizeWarningLimit: 800,
    rollupOptions: { output: { manualChunks: (id) => (id.includes("node_modules/three") ? "three" : undefined) } },
  },
  // In development the API server runs on API_PORT (npm run dev starts both and sets it
  // from .env; default 8080).
  server: { proxy: { "/api": `http://127.0.0.1:${process.env.API_PORT || 8080}` } },
})
