import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

const root = process.cwd()

export default defineConfig(({ mode }) => {
  const modeEnv = loadEnv(mode, root, '')
  const testEnv = loadEnv('test', root, '')
  const supabaseEnv = {
    VITE_SUPABASE_URL: modeEnv.VITE_SUPABASE_URL ?? testEnv.VITE_SUPABASE_URL,
    VITE_SUPABASE_ANON_KEY:
      modeEnv.VITE_SUPABASE_ANON_KEY ?? testEnv.VITE_SUPABASE_ANON_KEY,
  }

  if (process.env.VITEST) {
    for (const [key, value] of Object.entries(testEnv)) {
      if (process.env[key] === undefined) process.env[key] = value
    }
  }

  const developmentEnvFallbacks = {}
  if (mode === 'development') {
    for (const [key, value] of Object.entries(supabaseEnv)) {
      if (modeEnv[key] === undefined && value !== undefined) {
        developmentEnvFallbacks[`import.meta.env.${key}`] = JSON.stringify(value)
      }
    }
  }

  return {
    define: developmentEnvFallbacks,
    plugins: [react()],
    server: {
      proxy: { '/api': 'http://localhost:3000' },
    },
    test: {
      projects: [
        {
          extends: true,
          test: {
            name: 'web',
            environment: 'jsdom',
            include: ['src/**/*.test.{js,jsx}'],
            setupFiles: ['./tests/web.setup.js'],
          },
        },
        {
          test: {
            name: 'api',
            environment: 'node',
            include: ['tests/api/**/*.test.js'],
            globalSetup: ['./tests/api.global-setup.js'],
            // The API tests share one DB, so their files must run one after another.
            // `fileParallelism: false` is ignored inside a project, so a single fork is used instead.
            pool: 'forks',
            poolOptions: { forks: { singleFork: true } },
          },
        },
      ],
    },
  }
})
