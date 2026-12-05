let supabase = null

function getSupabaseConfig() {
  const runtimeEnv = globalThis.process?.env || {}
  return {
    url: import.meta.env.VITE_SUPABASE_URL || runtimeEnv.VITE_SUPABASE_URL || '',
    anonKey: import.meta.env.VITE_SUPABASE_ANON_KEY || runtimeEnv.VITE_SUPABASE_ANON_KEY || '',
  }
}

export function isSupabaseConfigured() {
  const { url, anonKey } = getSupabaseConfig()
  return Boolean(url && anonKey)
}

export async function getSupabase() {
  if (supabase) return supabase
  const { url, anonKey } = getSupabaseConfig()
  if (!url || !anonKey) {
    throw new Error('Login is not set up: VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are missing')
  }
  const { createClient } = await import('@supabase/supabase-js')
  supabase ??= createClient(url, anonKey)
  return supabase
}
