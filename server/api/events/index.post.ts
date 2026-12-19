import { defineEventHandler, readBody, createError } from 'h3'
import { eq } from 'drizzle-orm'
import { db, sqlite } from '../../db'
import { events, settings, inventoryMovements, auditLogs } from '../../db/schema'
import { requireAdmin } from '../../utils/auth'
import { getJalaliParts } from '../../../shared/utils/format'

export default defineEventHandler(async (event) => {
  const admin = await requireAdmin(event)
  const body = await readBody<{
    name?: string
    year?: string
    description?: string
    setActive?: boolean
    carryOverFromEventId?: number | null
  }>(event)

  const name = body?.name?.trim()
  const year = body?.year?.trim()
  if (!name || !year) {
    throw createError({ statusCode: 400, statusMessage: 'نام مراسم و سال الزامی است' })
  }

  const now = Date.now()
  const created = db.insert(events).values({
    name,
    year,
    description: body.description?.trim() || '',
    isLocked: false,
    createdAt: now
  }).returning().get()

  if (body.setActive !== false) {
    db.update(settings).set({ activeEventId: created.id }).where(eq(settings.id, 1)).run()
  }

  // Carry over remaining positive inventory from previous event if requested
  if (body.carryOverFromEventId) {
    const stockRows = sqlite.prepare(`
      SELECT item_id,
        SUM(CASE WHEN type = 'in' THEN quantity ELSE -quantity END) as remaining
      FROM inventory_movements
      WHERE event_id = ?
      GROUP BY item_id
      HAVING remaining > 0
    `).all(body.carryOverFromEventId) as Array<{ item_id: number; remaining: number }>

    const jalaliDate = getJalaliParts(now).jalaliDate
    for (const row of stockRows) {
      db.insert(inventoryMovements).values({
        eventId: created.id,
        itemId: row.item_id,
        type: 'in',
        quantity: row.remaining,
        paymentStatus: 'none',
        description: `مانده انتقالی از مراسم قبلی`,
        occurredAt: now,
        jalaliDate,
        createdById: admin.id,
        createdAt: now
      }).run()
    }
  }

  db.insert(auditLogs).values({
    userId: admin.id,
    action: 'create_event',
    entity: 'events',
    entityId: created.id,
    details: `ایجاد مراسم جدید: ${name} (${year})`,
    createdAt: now
  }).run()

  return created
})
