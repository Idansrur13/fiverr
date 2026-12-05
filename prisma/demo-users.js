import { createClient } from '@supabase/supabase-js'
import { getDemoAccounts, loadDemoGigs } from './seed-data.js'
import { isRunFromCli } from './cli.js'

const REQUIRED_ENV = [
  'SUPABASE_SERVICE_ROLE_KEY',
  'DEMO_SELLER_EMAIL',
  'DEMO_BUYER_EMAIL',
  'DEMO_PASSWORD',
]
const PASSWORD_MIN_LENGTH = 8

export function readDemoConfig(env = process.env) {
  const supabaseUrl = env.SUPABASE_URL || env.VITE_SUPABASE_URL
  const missing = [
    ...(supabaseUrl ? [] : ['SUPABASE_URL']),
    ...REQUIRED_ENV.filter((key) => !env[key]),
  ]
  if (missing.length) throw new Error(`Missing in .env: ${missing.join(', ')}`)
  if (env.DEMO_PASSWORD.length < PASSWORD_MIN_LENGTH) {
    throw new Error(`DEMO_PASSWORD must be at least ${PASSWORD_MIN_LENGTH} characters`)
  }

  return {
    supabaseUrl,
    serviceRoleKey: env.SUPABASE_SERVICE_ROLE_KEY,
    sellerEmail: env.DEMO_SELLER_EMAIL,
    buyerEmail: env.DEMO_BUYER_EMAIL,
    password: env.DEMO_PASSWORD,
  }
}

export async function upsertDemoUsers(
  authAdmin,
  { sellerEmail, buyerEmail, password },
  demoGigs = loadDemoGigs(),
) {
  const { seller, buyer } = getDemoAccounts(demoGigs)
  if (!seller || !buyer) throw new Error('The demo data has no seller or no buyer')

  const results = []
  for (const [account, email] of [
    [seller, sellerEmail],
    [buyer, buyerEmail],
  ]) {
    results.push(await upsertDemoUser(authAdmin, { ...account, email, password }))
  }
  return results
}

async function upsertDemoUser(authAdmin, { id, fullname, email, password }) {
  const attributes = { email, password, email_confirm: true, user_metadata: { fullname } }

  const { data, error: findError } = await authAdmin.getUserById(id)
  if (findError && findError.status !== 404) {
    throw new Error(`Could not look up ${email}: ${findError.message}`)
  }

  if (data?.user) {
    const { error } = await authAdmin.updateUserById(id, attributes)
    if (error) throw new Error(`Could not update ${email}: ${error.message}`)
    return { id, email, fullname, action: 'updated' }
  }

  const { error } = await authAdmin.createUser({ id, ...attributes })
  if (error) throw new Error(`Could not create ${email}: ${error.message}`)
  return { id, email, fullname, action: 'created' }
}

async function main() {
  const config = readDemoConfig()
  const supabase = createClient(config.supabaseUrl, config.serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const results = await upsertDemoUsers(supabase.auth.admin, config)
  results.forEach(({ action, email, fullname, id }) => {
    process.stdout.write(`${action} ${email} (${fullname}, ${id})\n`)
  })
}

if (isRunFromCli(import.meta.url)) {
  main().catch((err) => {
    process.stderr.write(`${err.message}\n`)
    process.exitCode = 1
  })
}
