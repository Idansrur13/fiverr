import { execSync } from 'node:child_process'
import { loadEnv } from 'vite'

function getDatabaseName(url) {
  try {
    return new URL(url).pathname.slice(1)
  } catch {
    return null
  }
}

function assertTestDatabase() {
  const databaseNames = new Set()
  for (const key of ['DATABASE_URL', 'DIRECT_URL']) {
    if (!process.env[key]) {
      throw new Error(
        `API tests require ${key} to point to a database whose name ends with "_test" (set it in .env.test)`,
      )
    }
    const dbName = getDatabaseName(process.env[key])
    if (!dbName?.endsWith('_test')) {
      throw new Error(
        `API tests delete data, so ${key} must point to a database whose name ends with "_test" (got "${dbName}")`,
      )
    }
    databaseNames.add(dbName)
  }
  if (databaseNames.size !== 1) {
    throw new Error(
      'API tests require DATABASE_URL and DIRECT_URL to point to the same test database',
    )
  }
}

export default function setup() {
  const testEnv = loadEnv('test', process.cwd(), '')
  for (const key of ['DATABASE_URL', 'DIRECT_URL']) {
    if (!process.env[key] && testEnv[key]) process.env[key] = testEnv[key]
  }
  assertTestDatabase()
  execSync('npx prisma migrate deploy', { stdio: 'inherit', env: process.env })
}
