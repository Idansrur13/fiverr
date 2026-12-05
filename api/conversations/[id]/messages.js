import { requireAppUser } from '../../_lib/auth.js'
import { createHandler } from '../../_lib/http.js'
import { prisma } from '../../_lib/prisma.js'
import {
  getMessageText,
  getQueryId,
  requireConversation,
  toConversationResponse,
  toMessageResponse,
} from '../../_lib/conversation.js'

export default createHandler({
  async GET(req, res) {
    const user = await requireAppUser(req)
    const conversation = await requireConversation(getQueryId(req.query.id), user.id)

    await prisma.message.updateMany({
      where: { conversationId: conversation.id, senderId: { not: user.id }, readAt: null },
      data: { readAt: new Date() },
    })
    const messages = await prisma.message.findMany({
      where: { conversationId: conversation.id },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    })

    return res.status(200).json({
      conversation: toConversationResponse(conversation, user.id),
      messages: messages.map(toMessageResponse),
    })
  },

  async POST(req, res) {
    const user = await requireAppUser(req)
    const conversation = await requireConversation(getQueryId(req.query.id), user.id)
    const text = getMessageText(req.body)
    const sentAt = new Date()

    const [message] = await prisma.$transaction([
      prisma.message.create({
        data: { conversationId: conversation.id, senderId: user.id, text, createdAt: sentAt },
      }),
      prisma.conversation.update({
        where: { id: conversation.id },
        data: { lastMessageAt: sentAt },
      }),
    ])

    return res.status(201).json(toMessageResponse(message))
  },
})
