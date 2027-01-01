import type { FullConfig } from '@playwright/test'
import { createServer } from 'vite'

// Keep the server in-process so teardown also closes it on Windows.
export default async function startServer(config: FullConfig) {
  const url = new URL(config.projects[0].use.baseURL!)
  Object.assign(process.env, {
    VITE_API_BASE_URL: 'http://127.0.0.1:8080',
    VITE_SUPABASE_URL: 'http://127.0.0.1:54321',
    VITE_SUPABASE_PUBLISHABLE_KEY: 'local-browser-test',
    VITE_TURNSTILE_SITE_KEY: '',
  })
  const server = await createServer({
    server: { host: url.hostname, port: Number(url.port), strictPort: true },
    envDir: false,
  })
  await server.listen()
  return () => server.close()
}
