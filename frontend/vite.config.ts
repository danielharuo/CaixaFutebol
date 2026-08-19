import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync, existsSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))

/** Lê PORT de `backend/.env` para o proxy acompanhar a API (evita 404 em outro app na 3001). */
function getBackendPortFromEnvFile(): string {
  const p = resolve(__dirname, '../backend/.env')
  if (!existsSync(p)) return '3001'
  const text = readFileSync(p, 'utf-8')
  const m = text.match(/^\s*PORT\s*=\s*"?(\d+)"?/m)
  return m ? m[1] : '3001'
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const target =
    env.VITE_PROXY_TARGET || `http://localhost:${getBackendPortFromEnvFile()}`

  return {
    assetsInclude: ['**/*.wasm'],
    server: {
      host: true,
      port: 5173,
      strictPort: false,
      proxy: {
        '/api': {
          target,
          changeOrigin: true,
        },
      },
    },
  }
})
