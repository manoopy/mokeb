import { defineEventHandler } from 'h3'
import { desc, eq } from 'drizzle-orm'
import { db } from '../db'
import { auditLogs, users } from '../db/schema'
import { requireAdmin } from '../utils/auth'

export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  return await db
    .select({
      id: auditLogs.id,
      action: auditLogs.action,
      entity: auditLogs.entity,
      entityId: auditLogs.entityId,
      details: auditLogs.details,
      createdAt: auditLogs.createdAt,
      userName: users.displayName
    })
    .from(auditLogs)
    .leftJoin(users, eq(auditLogs.userId, users.id))
    .orderBy(desc(auditLogs.id))
    .limit(100)
    .all()
})
