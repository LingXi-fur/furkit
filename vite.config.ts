import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '')
  return {
    base: env.GITHUB_PAGES_BASE || './',
    plugins: [vue(), tailwindcss()],
    build: {
      target: 'es2022',
      sourcemap: false,
    },
  }
})
