import { describe, it, expect, beforeAll, beforeEach, afterAll, vi } from 'vitest'
import { randomUUID } from 'node:crypto'
import conversationsHandler from '../../api/conversations/index.js'
import messagesHandler from '../../api/conversations/[id]/messages.js'
import { prisma } from '../../api/_lib/prisma.js'
import { createMockReq, createMockRes } from './helpers.js'

const { getUser } = vi.hoisted(() => ({ getUser: vi.fn() }))

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({ auth: { getUser } }),
}))

const users = {}

async function createUser(key, fullname) {
  const id = randomUUID()
  users[key] = await prisma.user.create({
    data: {
      id,
      username: `${key}_${id.slice(0, 8)}`,
      fullname,
      imgUrl: `https://img.test/${key}.png`,
      isSeller: false,
    },
  })
}

async function callApi(handler, { as, method = 'GET', body, query = {} } = {}) {
  const res = createMockRes()
  const headers = as ? { authorization: `Bearer token-${as}` } : {}
  await handler(createMockReq({ method, body, query, headers }), res)
  return res
}

function startConversation(as, withUser) {
  return callApi(conversationsHandler, {
    as,
    method: 'POST',
    body: { userId: users[withUser].id },
  })
}

function sendMessage(as, conversationId, text) {
  return callApi(messagesHandler, {
    as,
    method: 'POST',
    query: { id: conversationId },
    body: { text },
  })
}

function deleteConversations() {
  const userIds = Object.values(users).map(({ id }) => id)
  return prisma.conversation.deleteMany({
    where: { OR: [{ userAId: { in: userIds } }, { userBId: { in: userIds } }] },
  })
}

beforeAll(async () => {
  await createUser('maya', 'Maya Cohen')
  await createUser('noa', 'Noa Levi')
  await createUser('dan', 'Dan Bar')
  getUser.mockImplementation(async (token) => {
    const key = token?.replace('token-', '')
    return users[key]
      ? { data: { user: { id: users[key].id, email: `${key}@test.com` } }, error: null }
      : { data: { user: null }, error: new Error('Invalid JWT') }
  })
})

beforeEach(async () => {
  await deleteConversations()
})

afterAll(async () => {
  await prisma.user.deleteMany({ where: { id: { in: Object.values(users).map(({ id }) => id) } } })
  await prisma.$disconnect()
})

describe('/api/conversations', () => {
  it('returns 401 without a token', async () => {
    const conversationId = randomUUID()
    const responses = await Promise.all([
      callApi(conversationsHandler),
      callApi(conversationsHandler, { method: 'POST', body: { userId: users.noa.id } }),
      callApi(messagesHandler, { query: { id: conversationId } }),
      callApi(messagesHandler, {
        method: 'POST',
        query: { id: conversationId },
        body: { text: 'Hi' },
      }),
    ])

    responses.forEach((res) => expect(res.statusCode).toBe(401))
  })

  it('creates a conversation with another user', async () => {
    const res = await startConversation('maya', 'noa')

    expect(res.statusCode).toBe(201)
    expect(res.body).toMatchObject({
      otherUser: { id: users.noa.id, fullname: 'Noa Levi', imgUrl: 'https://img.test/noa.png' },
      lastMessage: null,
      unreadCount: 0,
    })
    const saved = await prisma.conversation.findUnique({ where: { id: res.body.id } })
    expect(saved.userAId < saved.userBId).toBe(true)
    expect([saved.userAId, saved.userBId].sort()).toEqual([users.maya.id, users.noa.id].sort())
  })

  it('returns the same conversation for the same two users', async () => {
    const first = await startConversation('maya', 'noa')
    const again = await startConversation('maya', 'noa')
    const fromOtherSide = await startConversation('noa', 'maya')

    expect(again.statusCode).toBe(200)
    expect(again.body.id).toBe(first.body.id)
    expect(fromOtherSide.body.id).toBe(first.body.id)
    expect(fromOtherSide.body.otherUser.id).toBe(users.maya.id)
    expect(await prisma.conversation.count({ where: { id: first.body.id } })).toBe(1)
  })

  it('rejects a conversation with yourself', async () => {
    const res = await startConversation('maya', 'maya')

    expect(res.statusCode).toBe(400)
  })

  it('returns 400 without a userId and 404 for a user that does not exist', async () => {
    const [missing, unknown, notUuid] = await Promise.all([
      callApi(conversationsHandler, { as: 'maya', method: 'POST', body: {} }),
      callApi(conversationsHandler, { as: 'maya', method: 'POST', body: { userId: randomUUID() } }),
      callApi(conversationsHandler, { as: 'maya', method: 'POST', body: { userId: 'u101' } }),
    ])

    expect(missing.statusCode).toBe(400)
    expect(unknown.statusCode).toBe(404)
    expect(notUuid.statusCode).toBe(404)
  })

  it('lists only the conversations of the logged in user, newest first', async () => {
    const withNoa = await startConversation('maya', 'noa')
    const withDan = await startConversation('maya', 'dan')
    const noaAndDan = await startConversation('noa', 'dan')
    await sendMessage('maya', withNoa.body.id, 'First')
    await sendMessage('dan', withDan.body.id, 'Later')
    await sendMessage('noa', noaAndDan.body.id, 'Not for Maya')

    const res = await callApi(conversationsHandler, { as: 'maya' })

    expect(res.statusCode).toBe(200)
    expect(res.body.conversations.map(({ id }) => id)).toEqual([withDan.body.id, withNoa.body.id])
    expect(res.body.conversations[0]).toMatchObject({
      otherUser: { id: users.dan.id, fullname: 'Dan Bar' },
      lastMessage: { text: 'Later', senderId: users.dan.id },
    })
  })

  it('counts the unread messages', async () => {
    const withNoa = await startConversation('maya', 'noa')
    const withDan = await startConversation('maya', 'dan')
    await sendMessage('noa', withNoa.body.id, 'One')
    await sendMessage('noa', withNoa.body.id, 'Two')
    await sendMessage('maya', withNoa.body.id, 'My own message is not unread')
    await sendMessage('maya', withDan.body.id, 'Dan has not answered')

    const res = await callApi(conversationsHandler, { as: 'maya' })
    const unreadById = Object.fromEntries(
      res.body.conversations.map(({ id, unreadCount }) => [id, unreadCount]),
    )

    expect(unreadById).toEqual({ [withNoa.body.id]: 2, [withDan.body.id]: 0 })
    expect(res.body.unreadCount).toBe(1)
  })
})

describe('/api/conversations/[id]/messages', () => {
  it('returns 403 for the messages of another conversation', async () => {
    const noaAndDan = await startConversation('noa', 'dan')

    const [read, send] = await Promise.all([
      callApi(messagesHandler, { as: 'maya', query: { id: noaAndDan.body.id } }),
      sendMessage('maya', noaAndDan.body.id, 'Hi'),
    ])

    expect(read.statusCode).toBe(403)
    expect(send.statusCode).toBe(403)
  })

  it('returns 404 for an id that is not a uuid or does not exist', async () => {
    const [notUuid, unknown] = await Promise.all([
      callApi(messagesHandler, { as: 'maya', query: { id: 'not-a-uuid' } }),
      callApi(messagesHandler, { as: 'maya', query: { id: randomUUID() } }),
    ])

    expect(notUuid.statusCode).toBe(404)
    expect(unknown.statusCode).toBe(404)
  })

  it('sends a message and updates lastMessageAt', async () => {
    const conversation = await startConversation('maya', 'noa')

    const res = await sendMessage('maya', conversation.body.id, '  Hi Noa, is the logo ready?  ')

    expect(res.statusCode).toBe(201)
    expect(res.body).toMatchObject({
      conversationId: conversation.body.id,
      senderId: users.maya.id,
      text: 'Hi Noa, is the logo ready?',
      readAt: null,
    })
    const saved = await prisma.conversation.findUnique({ where: { id: conversation.body.id } })
    expect(saved.lastMessageAt.getTime()).toBe(new Date(res.body.createdAt).getTime())
  })

  it('rejects an empty or too long message', async () => {
    const conversation = await startConversation('maya', 'noa')

    const responses = await Promise.all([
      sendMessage('maya', conversation.body.id, '   '),
      sendMessage('maya', conversation.body.id, 'a'.repeat(2001)),
      sendMessage('maya', conversation.body.id, 42),
    ])
    const longest = await sendMessage('maya', conversation.body.id, 'a'.repeat(2000))

    responses.forEach((res) => expect(res.statusCode).toBe(400))
    expect(longest.statusCode).toBe(201)
    expect(await prisma.message.count({ where: { conversationId: conversation.body.id } })).toBe(1)
  })

  it('marks the messages of the other user as read', async () => {
    const conversation = await startConversation('maya', 'noa')
    await sendMessage('noa', conversation.body.id, 'Hi Maya')
    await sendMessage('maya', conversation.body.id, 'Hi Noa')

    const res = await callApi(messagesHandler, { as: 'maya', query: { id: conversation.body.id } })

    expect(res.statusCode).toBe(200)
    expect(res.body.conversation.otherUser.id).toBe(users.noa.id)
    expect(res.body.messages.map(({ text }) => text)).toEqual(['Hi Maya', 'Hi Noa'])
    const [fromNoa, fromMaya] = res.body.messages
    expect(fromNoa.readAt).not.toBeNull()
    expect(fromMaya.readAt).toBeNull()

    const list = await callApi(conversationsHandler, { as: 'maya' })
    expect(list.body.conversations[0].unreadCount).toBe(0)
    expect(list.body.unreadCount).toBe(0)
  })
})
