import { defineEventHandler, readBody, getRouterParam, createError } from 'h3'
import { eq } from 'drizzle-orm'
import { db } from '../../db'
import { events, auditLogs } from '../../db/schema'
import { requireAdmin } from '../../utils/auth'

export default defineEventHandler(async (event) => {
  const admin = await requireAdmin(event)
  const id = Number(getRouterParam(event, 'id'))
  if (!id || Number.isNaN(id)) {
    throw createError({ statusCode: 400, statusMessage: 'شناسه مراسم نامعتبر است' })
  }

  const existing = await db.select().from(events).where(eq(events.id, id)).get()
  if (!existing) {
    throw createError({ statusCode: 404, statusMessage: 'مراسم یافت نشد' })
  }

  const body = await readBody<{
    name?: string
    year?: string
    description?: string
    isLocked?: boolean
  }>(event)

  const updates: Partial<typeof events.$inferInsert> = {}
  if (body.name !== undefined) updates.name = body.name.trim() || existing.name
  if (body.year !== undefined) updates.year = body.year.trim() || existing.year
  if (body.description !== undefined) updates.description = body.description.trim()
  if (body.isLocked !== undefined) updates.isLocked = body.isLocked

  const updated = await db.update(events).set(updates).where(eq(events.id, id)).returning().get()

  await db.insert(auditLogs).values({
    userId: admin.id,
    action: body.isLocked !== undefined ? (body.isLocked ? 'lock_event' : 'unlock_event') : 'update_event',
    entity: 'events',
    entityId: id,
    details: `ویرایش مراسم ${updated.name} (قفل: ${updated.isLocked ? 'بله' : 'خیر'})`,
    createdAt: Date.now()
  }).run()

  return updated
})
