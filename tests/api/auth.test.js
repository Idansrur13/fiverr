import { describe, it, expect, afterAll, vi } from 'vitest'
import { randomUUID } from 'node:crypto'
import {
  getBearerToken,
  getSupabaseConfig,
  requireAppUser,
  requireUser,
} from '../../api/_lib/auth.js'
import { HttpError } from '../../api/_lib/http.js'
import { prisma } from '../../api/_lib/prisma.js'
import { createMockReq } from './helpers.js'

const { getUser } = vi.hoisted(() => ({ getUser: vi.fn() }))

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({ auth: { getUser } }),
}))

const createdUserIds = []

afterAll(async () => {
  await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } })
  await prisma.$disconnect()
})

describe('getBearerToken', () => {
  it('reads the token from a Bearer authorization header', () => {
    const req = createMockReq({ headers: { authorization: 'Bearer abc123' } })
    expect(getBearerToken(req)).toBe('abc123')
  })

  it('returns null when the header is missing or malformed', () => {
    expect(getBearerToken(createMockReq())).toBeNull()
    expect(getBearerToken(createMockReq({ headers: { authorization: 'Basic abc' } }))).toBeNull()
    expect(getBearerToken(createMockReq({ headers: { authorization: 'Bearer' } }))).toBeNull()
  })
})

describe('getSupabaseConfig', () => {
  it('uses the server variables when they are set', () => {
    const config = getSupabaseConfig({
      SUPABASE_URL: 'https://server.supabase.co',
      SUPABASE_ANON_KEY: 'server-key',
      VITE_SUPABASE_URL: 'https://client.supabase.co',
      VITE_SUPABASE_ANON_KEY: 'client-key',
    })

    expect(config).toEqual({ url: 'https://server.supabase.co', anonKey: 'server-key' })
  })

  it('falls back to the VITE variables when the server ones are missing or empty', () => {
    const config = getSupabaseConfig({
      SUPABASE_URL: '',
      VITE_SUPABASE_URL: 'https://client.supabase.co',
      VITE_SUPABASE_ANON_KEY: 'client-key',
    })

    expect(config).toEqual({ url: 'https://client.supabase.co', anonKey: 'client-key' })
  })
})

describe('requireUser', () => {
  it('rejects a request without a token with 401', async () => {
    const promise = requireUser(createMockReq())

    await expect(promise).rejects.toBeInstanceOf(HttpError)
    await expect(promise).rejects.toMatchObject({ status: 401 })
  })
})

describe('requireAppUser', () => {
  it('creates the app user with the name and picture from Google', async () => {
    const id = randomUUID()
    createdUserIds.push(id)
    getUser.mockResolvedValue({
      data: {
        user: {
          id,
          email: `dana.levi+${id.slice(0, 8)}@gmail.com`,
          app_metadata: { provider: 'google' },
          user_metadata: {
            full_name: 'Dana Levi',
            name: 'Dana',
            avatar_url: 'https://lh3.googleusercontent.com/a/dana',
            picture: 'https://lh3.googleusercontent.com/a/other',
          },
        },
      },
      error: null,
    })

    const user = await requireAppUser(createMockReq({ headers: { authorization: 'Bearer token' } }))

    expect(user).toMatchObject({
      id,
      fullname: 'Dana Levi',
      imgUrl: 'https://lh3.googleusercontent.com/a/dana',
      isSeller: false,
    })
    expect(await prisma.user.count({ where: { id } })).toBe(1)
  })

  it('creates the app user for a Facebook account without an email', async () => {
    const id = randomUUID()
    const nameSuffix = id.slice(0, 6)
    createdUserIds.push(id)
    getUser.mockResolvedValue({
      data: {
        user: {
          id,
          email: null,
          app_metadata: { provider: 'facebook' },
          user_metadata: {
            full_name: `Noa Ben ${nameSuffix}`,
            avatar_url: 'https://graph.facebook.com/noa/picture',
          },
        },
      },
      error: null,
    })

    const user = await requireAppUser(createMockReq({ headers: { authorization: 'Bearer token' } }))

    expect(user).toMatchObject({
      id,
      username: `noaben${nameSuffix}`,
      fullname: `Noa Ben ${nameSuffix}`,
      imgUrl: 'https://graph.facebook.com/noa/picture',
    })
  })
})
