import { defineEventHandler, getRouterParam, createError } from 'h3'
import { eq } from 'drizzle-orm'
import { db, libsqlClient } from '../../../db'
import { inventoryMovements, auditLogs } from '../../../db/schema'
import { requireAdmin, assertEventMutable } from '../../../utils/auth'

export default defineEventHandler(async (event) => {
  const admin = await requireAdmin(event)
  const id = Number(getRouterParam(event, 'id'))
  if (!id || Number.isNaN(id)) {
    throw createError({ statusCode: 400, statusMessage: 'شناسه گردش انبار نامعتبر است' })
  }

  const m = await db.select().from(inventoryMovements).where(eq(inventoryMovements.id, id)).get()
  if (!m) {
    throw createError({ statusCode: 404, statusMessage: 'گردش انبار یافت نشد' })
  }

  await assertEventMutable(m.eventId, admin)

  if (m.invoiceId) {
    throw createError({
      statusCode: 400,
      statusMessage: `این ردیف مربوط به فاکتور شماره #${m.invoiceId} است. برای تغییر یا حذف، از صفحه «فاکتور خرید و خرج روزانه» اقدام کنید.`
    })
  }

  // If deleting an 'in' movement, ensure stock won't become negative
  if (m.type === 'in') {
    const res = await libsqlClient.execute({
      sql: `SELECT COALESCE(SUM(CASE WHEN type = 'in' THEN quantity ELSE -quantity END), 0) as remaining
            FROM inventory_movements
            WHERE event_id = ? AND item_id = ?`,
      args: [m.eventId, m.itemId]
    })
    const remaining = Number(res.rows[0]?.remaining ?? 0)
    if (remaining - m.quantity < 0) {
      throw createError({
        statusCode: 400,
        statusMessage: 'با حذف این ورودی، موجودی انبار منفی می‌شود. ابتدا مصرف‌های ثبت‌شده را اصلاح کنید.'
      })
    }
  }

  await db.delete(inventoryMovements).where(eq(inventoryMovements.id, id)).run()

  await db.insert(auditLogs).values({
    userId: admin.id,
    action: 'delete_inventory_movement',
    entity: 'inventory_movements',
    entityId: id,
    details: `حذف گردش انبار (${m.type === 'in' ? 'ورود' : 'مصرف'} ${m.quantity})`,
    createdAt: Date.now()
  }).run()

  return { ok: true }
})
