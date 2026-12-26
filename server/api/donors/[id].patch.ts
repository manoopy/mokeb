import { defineEventHandler, getRouterParam, readBody, createError } from 'h3'
import { eq } from 'drizzle-orm'
import { db } from '../../db'
import { donors, auditLogs } from '../../db/schema'
import { requireUser } from '../../utils/auth'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const id = Number(getRouterParam(event, 'id'))
  if (!id || Number.isNaN(id)) {
    throw createError({ statusCode: 400, statusMessage: 'شناسه متبرع نامعتبر است' })
  }

  const existing = await db.select().from(donors).where(eq(donors.id, id)).get()
  if (!existing) {
    throw createError({ statusCode: 404, statusMessage: 'متبرع یافت نشد' })
  }

  const body = await readBody<{ name?: string; phone?: string; notes?: string }>(event)
  const name = body?.name?.trim()
  if (!name) {
    throw createError({ statusCode: 400, statusMessage: 'نام متبرع الزامی است' })
  }

  const updated = await db.update(donors).set({
    name,
    phone: body.phone?.trim() || '',
    notes: body.notes?.trim() || ''
  }).where(eq(donors.id, id)).returning().get()

  await db.insert(auditLogs).values({
    userId: user.id,
    action: 'update_donor',
    entity: 'donors',
    entityId: id,
    details: `ویرایش متبرع: ${name}`,
    createdAt: Date.now()
  }).run()

  return updated
})
