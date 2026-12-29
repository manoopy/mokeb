import { defineEventHandler, getRouterParam, createError } from 'h3'
import { eq } from 'drizzle-orm'
import { db } from '../../db'
import { donors, transactions, auditLogs } from '../../db/schema'
import { requireAdmin, assertEventMutable } from '../../utils/auth'

export default defineEventHandler(async (event) => {
  const admin = await requireAdmin(event)
  const id = Number(getRouterParam(event, 'id'))
  if (!id || Number.isNaN(id)) {
    throw createError({ statusCode: 400, statusMessage: 'شناسه متبرع نامعتبر است' })
  }

  const existing = await db.select().from(donors).where(eq(donors.id, id)).get()
  if (!existing) {
    throw createError({ statusCode: 404, statusMessage: 'متبرع یافت نشد' })
  }

  // Ensure none of this donor's transactions belong to a locked event
  const donorTxs = await db.select().from(transactions).where(eq(transactions.donorId, id)).all()
  const checkedEvents = new Set<number>()
  for (const tx of donorTxs) {
    if (!checkedEvents.has(tx.eventId)) {
      await assertEventMutable(tx.eventId, admin)
      checkedEvents.add(tx.eventId)
    }
  }

  await db.delete(transactions).where(eq(transactions.donorId, id)).run()
  await db.delete(donors).where(eq(donors.id, id)).run()

  await db.insert(auditLogs).values({
    userId: admin.id,
    action: 'delete_donor',
    entity: 'donors',
    entityId: id,
    details: `حذف متبرع: ${existing.name} (به همراه ${donorTxs.length} تبرع ثبت‌شده)`,
    createdAt: Date.now()
  }).run()

  return { ok: true }
})
