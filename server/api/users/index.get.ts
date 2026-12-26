import { defineEventHandler } from 'h3'
import { asc } from 'drizzle-orm'
import { db } from '../../db'
import { users } from '../../db/schema'
import { requireAdmin } from '../../utils/auth'

export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  return await db.select({
    id: users.id,
    username: users.username,
    displayName: users.displayName,
    role: users.role,
    isActive: users.isActive,
    createdAt: users.createdAt
  }).from(users).orderBy(asc(users.id)).all()
})
