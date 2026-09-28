import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  // Where the Express API lives. Defaults to :3001, but the port is
  // configurable because :3001 is frequently occupied by another local
  // project — in that case run the API elsewhere and start Vite with
  //   API_PROXY_TARGET=http://localhost:3011 npm run dev
  // Without this the dev server proxies /api to whatever else owns :3001 and
  // every dashboard silently falls back to mock data.
  const apiTarget =
    process.env.API_PROXY_TARGET ||
    env.API_PROXY_TARGET ||
    process.env.VITE_API_ORIGIN ||
    env.VITE_API_ORIGIN ||
    'http://localhost:3001'

  return {
    plugins: [
      react(),
      tailwindcss(),
    ],
    server: {
      host: true,
      port: 5173,
      proxy: {
        '/api': {
          target: apiTarget,
          changeOrigin: true,
          secure: false,
        },
        '/ws': {
          target: apiTarget.replace(/^http/, 'ws'),
          ws: true,
        },
      },
    },
    preview: {
      host: true,
      port: 4173,
    },
  }
})
