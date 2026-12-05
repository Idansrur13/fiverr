import { describe, it, expect, vi } from 'vitest'
import { readDemoConfig, upsertDemoUsers } from '../prisma/demo-users.js'
import { getDemoAccounts, loadDemoGigs } from '../prisma/seed-data.js'

const demoGigs = loadDemoGigs()
const { seller, buyer } = getDemoAccounts(demoGigs)
const config = {
  sellerEmail: 'seller@demo.test',
  buyerEmail: 'buyer@demo.test',
  password: 'demo-password-1',
}

function createAuthAdmin({ existingIds = [] } = {}) {
  return {
    getUserById: vi.fn(async (id) =>
      existingIds.includes(id)
        ? { data: { user: { id } }, error: null }
        : { data: { user: null }, error: { status: 404, message: 'User not found' } },
    ),
    createUser: vi.fn(async (attributes) => ({ data: { user: attributes }, error: null })),
    updateUserById: vi.fn(async (id, attributes) => ({
      data: { user: { id, ...attributes } },
      error: null,
    })),
  }
}

describe('demo users', () => {
  it('creates the demo users with the seeded ids', async () => {
    const authAdmin = createAuthAdmin()

    const results = await upsertDemoUsers(authAdmin, config, demoGigs)

    expect(authAdmin.createUser).toHaveBeenCalledTimes(2)
    expect(authAdmin.createUser).toHaveBeenCalledWith({
      id: seller.id,
      email: 'seller@demo.test',
      password: 'demo-password-1',
      email_confirm: true,
      user_metadata: { fullname: seller.fullname },
    })
    expect(authAdmin.createUser).toHaveBeenCalledWith(
      expect.objectContaining({ id: buyer.id, email: 'buyer@demo.test', email_confirm: true }),
    )
    expect(results.map(({ action }) => action)).toEqual(['created', 'created'])
  })

  it('updates an existing demo user instead of failing', async () => {
    const authAdmin = createAuthAdmin({ existingIds: [seller.id] })

    const results = await upsertDemoUsers(authAdmin, config, demoGigs)

    expect(authAdmin.updateUserById).toHaveBeenCalledWith(
      seller.id,
      expect.objectContaining({ email: 'seller@demo.test', password: 'demo-password-1' }),
    )
    expect(authAdmin.createUser).toHaveBeenCalledTimes(1)
    expect(authAdmin.createUser).toHaveBeenCalledWith(expect.objectContaining({ id: buyer.id }))
    expect(results.map(({ action }) => action)).toEqual(['updated', 'created'])
  })

  it('stops with the Supabase error when a user cannot be created', async () => {
    const authAdmin = createAuthAdmin()
    authAdmin.createUser.mockResolvedValue({
      data: { user: null },
      error: { message: 'A user with this email address has already been registered' },
    })

    await expect(upsertDemoUsers(authAdmin, config, demoGigs)).rejects.toThrow(
      'Could not create seller@demo.test: A user with this email address has already been registered',
    )
  })

  it('picks the seller with the most gigs and a buyer who is not a seller', () => {
    const gigsBySeller = demoGigs.filter(({ owner }) => owner.id === seller.username).length
    const sellerIds = new Set(demoGigs.map(({ owner }) => owner.id))

    demoGigs.forEach(({ owner }) => {
      const ownerGigs = demoGigs.filter((demoGig) => demoGig.owner.id === owner.id).length
      expect(ownerGigs).toBeLessThanOrEqual(gigsBySeller)
    })
    expect(sellerIds.has(buyer.username)).toBe(false)
  })

  it('asks for the missing variables and reads the server key without VITE_', () => {
    expect(() => readDemoConfig({ VITE_SUPABASE_SERVICE_ROLE_KEY: 'key' })).toThrow(
      'Missing in .env: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, DEMO_SELLER_EMAIL, DEMO_BUYER_EMAIL, DEMO_PASSWORD',
    )

    expect(
      readDemoConfig({
        SUPABASE_URL: 'https://demo.supabase.co',
        SUPABASE_SERVICE_ROLE_KEY: 'service-key',
        DEMO_SELLER_EMAIL: 'seller@demo.test',
        DEMO_BUYER_EMAIL: 'buyer@demo.test',
        DEMO_PASSWORD: 'demo-password-1',
      }),
    ).toEqual({
      supabaseUrl: 'https://demo.supabase.co',
      serviceRoleKey: 'service-key',
      ...config,
    })
  })
})
