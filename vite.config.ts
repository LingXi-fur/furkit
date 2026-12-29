import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '')
  return {
    base: env.GITHUB_PAGES_BASE || './',
    plugins: [
      vue(), tailwindcss(),
      {
        name: 'furkit-offline-list',
        apply: 'build',
        enforce: 'post',
        generateBundle(_, bundle) {
          const assets = Object.keys(bundle).filter(path => /^assets\/[\w.-]+\.(js|css)$/.test(path)).sort()
          this.emitFile({ type: 'asset', fileName: 'offline.json', source: JSON.stringify(assets) })
        },
      },
    ],
    build: {
      target: 'es2022',
      sourcemap: false,
    },
  }
})
