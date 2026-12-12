import { HttpError } from './http.js'
import { prisma } from './prisma.js'

export const MESSAGE_MAX_LENGTH = 2000

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const PARTICIPANT_SELECT = { id: true, fullname: true, imgUrl: true }

export const CONVERSATION_INCLUDE = {
  userA: { select: PARTICIPANT_SELECT },
  userB: { select: PARTICIPANT_SELECT },
  messages: { orderBy: { createdAt: 'desc' }, take: 1 },
}

export function isUuid(value) {
  return typeof value === 'string' && UUID_REGEX.test(value)
}

export function getQueryId(value) {
  return Array.isArray(value) ? value[0] : value
}

export function sortParticipants(userId, otherUserId) {
  return userId < otherUserId ? [userId, otherUserId] : [otherUserId, userId]
}

export function isParticipant(conversation, userId) {
  return conversation.userAId === userId || conversation.userBId === userId
}

export async function requireConversation(conversationId, userId) {
  if (!isUuid(conversationId)) throw new HttpError(404, 'Conversation not found')

  const conversation = await prisma.conversation.findUnique({
    where: { id: conversationId },
    include: CONVERSATION_INCLUDE,
  })
  if (!conversation) throw new HttpError(404, 'Conversation not found')
  if (!isParticipant(conversation, userId)) {
    throw new HttpError(403, 'You are not part of this conversation')
  }
  return conversation
}

export function getMessageText(body) {
  const text = typeof body?.text === 'string' ? body.text.trim() : ''
  if (!text || text.length > MESSAGE_MAX_LENGTH) {
    throw new HttpError(400, `text must be 1 to ${MESSAGE_MAX_LENGTH} characters`)
  }
  return text
}

export function toMessageResponse({ id, conversationId, senderId, text, createdAt, readAt }) {
  return { id, conversationId, senderId, text, createdAt, readAt }
}

export function toConversationResponse(conversation, userId, unreadCount = 0) {
  const otherUser = conversation.userAId === userId ? conversation.userB : conversation.userA
  const [lastMessage] = conversation.messages ?? []
  return {
    id: conversation.id,
    otherUser,
    lastMessage: lastMessage ? toMessageResponse(lastMessage) : null,
    unreadCount,
    createdAt: conversation.createdAt,
    lastMessageAt: conversation.lastMessageAt,
  }
}

export async function countUnreadByConversation(conversationIds, userId) {
  if (!conversationIds.length) return {}
  const groups = await prisma.message.groupBy({
    by: ['conversationId'],
    where: { conversationId: { in: conversationIds }, senderId: { not: userId }, readAt: null },
    _count: { _all: true },
  })
  return Object.fromEntries(groups.map((group) => [group.conversationId, group._count._all]))
}
