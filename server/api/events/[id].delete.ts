import { defineEventHandler, getRouterParam, createError } from 'h3'
import { eq } from 'drizzle-orm'
import { db } from '../../db'
import { events, settings, inventoryMovements, transactions, invoices, openAccounts, auditLogs } from '../../db/schema'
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

  if (existing.isLocked) {
    throw createError({
      statusCode: 400,
      statusMessage: 'این مراسم قفل‌شده است. برای حذف، ابتدا قفل آن را باز کنید.'
    })
  }

  const appSettings = await db.select().from(settings).where(eq(settings.id, 1)).get()
  if (appSettings?.activeEventId === id) {
    throw createError({
      statusCode: 400,
      statusMessage: 'مراسم فعال قابل حذف نیست. ابتدا مراسم دیگری را به‌عنوان فعال انتخاب کنید.'
    })
  }

  await db.delete(inventoryMovements).where(eq(inventoryMovements.eventId, id)).run()
  await db.delete(transactions).where(eq(transactions.eventId, id)).run()
  await db.delete(invoices).where(eq(invoices.eventId, id)).run()
  await db.delete(openAccounts).where(eq(openAccounts.eventId, id)).run()
  await db.delete(events).where(eq(events.id, id)).run()

  await db.insert(auditLogs).values({
    userId: admin.id,
    action: 'delete_event',
    entity: 'events',
    entityId: id,
    details: `حذف کامل مراسم: ${existing.name} (${existing.year})`,
    createdAt: Date.now()
  }).run()

  return { ok: true }
})
