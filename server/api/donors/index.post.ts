import { defineEventHandler, readBody, createError } from 'h3'
import { db } from '../../db'
import { donors, auditLogs } from '../../db/schema'
import { requireUser } from '../../utils/auth'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const body = await readBody<{ name?: string; phone?: string; notes?: string }>(event)
  const name = body?.name?.trim()
  if (!name) {
    throw createError({ statusCode: 400, statusMessage: 'نام متبرع الزامی است' })
  }

  const now = Date.now()
  const created = await db.insert(donors).values({
    name,
    phone: body.phone?.trim() || '',
    notes: body.notes?.trim() || '',
    createdAt: now
  }).returning().get()

  await db.insert(auditLogs).values({
    userId: user.id,
    action: 'create_donor',
    entity: 'donors',
    entityId: created.id,
    details: `ثبت متبرع جدید: ${name}`,
    createdAt: now
  }).run()

  return created
})
