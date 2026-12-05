import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

const testEnv = loadEnv('test', process.cwd(), '')
for (const [key, value] of Object.entries(testEnv)) {
  if (process.env.VITEST && process.env[key] === undefined) process.env[key] = value
}

export default defineConfig({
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
          name: 'scripts',
          environment: 'node',
          include: ['tests/*.test.js'],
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
})
