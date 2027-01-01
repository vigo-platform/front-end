import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const apiTarget = env.VITE_API_BASE_URL || 'https://api.vigoapp.ir'

  return {
    plugins: [react(), tailwindcss()],
    build: { manifest: true },
    server: {
      host: env.VITE_BASE_APPLICATION_SERVER,
      port: Number(env.VITE_BASE_APPLICATION_PORT) || 5173,
      proxy: /^https?:\/\//i.test(apiTarget ?? '') ? {
        '/api/': {
          target: apiTarget,
          changeOrigin: true,
          configure(proxy) {
            const targetOrigin = new URL(apiTarget).origin
            proxy.on('proxyReq', outgoing => {
              // The API rejects foreign Origin headers with 403, so present it
              // as a same-origin request from its own host.
              outgoing.setHeader('Origin', targetOrigin)
              outgoing.setHeader('Referer', targetOrigin + '/')
            })
          },
        },
      } : undefined,
    },
  }
})
