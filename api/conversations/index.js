import { requireAppUser } from '../_lib/auth.js'
import { createHandler, HttpError } from '../_lib/http.js'
import { prisma } from '../_lib/prisma.js'
import {
  CONVERSATION_INCLUDE,
  countUnreadByConversation,
  isUuid,
  sortParticipants,
  toConversationResponse,
} from '../_lib/conversation.js'

export default createHandler({
  async GET(req, res) {
    const user = await requireAppUser(req)
    const conversations = await prisma.conversation.findMany({
      where: { OR: [{ userAId: user.id }, { userBId: user.id }] },
      orderBy: [{ lastMessageAt: 'desc' }, { createdAt: 'desc' }],
      include: CONVERSATION_INCLUDE,
    })
    const unreadByConversation = await countUnreadByConversation(
      conversations.map(({ id }) => id),
      user.id,
    )

    return res.status(200).json({
      conversations: conversations.map((conversation) =>
        toConversationResponse(conversation, user.id, unreadByConversation[conversation.id] ?? 0),
      ),
      unreadCount: Object.keys(unreadByConversation).length,
    })
  },

  async POST(req, res) {
    const user = await requireAppUser(req)
    const otherUserId = req.body?.userId
    if (typeof otherUserId !== 'string' || !otherUserId) {
      throw new HttpError(400, 'userId is required')
    }
    if (otherUserId === user.id)
      throw new HttpError(400, 'You cannot start a conversation with yourself')
    if (!isUuid(otherUserId)) throw new HttpError(404, 'User not found')

    const otherUser = await prisma.user.findUnique({
      where: { id: otherUserId },
      select: { id: true },
    })
    if (!otherUser) throw new HttpError(404, 'User not found')

    const [userAId, userBId] = sortParticipants(user.id, otherUserId)
    const existing = await findConversation(userAId, userBId)
    if (existing) return res.status(200).json(await withUnreadCount(existing, user.id))

    try {
      const conversation = await prisma.conversation.create({
        data: { userAId, userBId },
        include: CONVERSATION_INCLUDE,
      })
      return res.status(201).json(toConversationResponse(conversation, user.id))
    } catch (err) {
      if (err.code !== 'P2002') throw err
      const conversation = await findConversation(userAId, userBId)
      return res.status(200).json(await withUnreadCount(conversation, user.id))
    }
  },
})

function findConversation(userAId, userBId) {
  return prisma.conversation.findUnique({
    where: { userAId_userBId: { userAId, userBId } },
    include: CONVERSATION_INCLUDE,
  })
}

async function withUnreadCount(conversation, userId) {
  const unreadByConversation = await countUnreadByConversation([conversation.id], userId)
  return toConversationResponse(conversation, userId, unreadByConversation[conversation.id] ?? 0)
}
