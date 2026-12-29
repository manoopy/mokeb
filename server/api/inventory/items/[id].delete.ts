import { defineEventHandler, getRouterParam, createError } from 'h3'
import { eq } from 'drizzle-orm'
import { db } from '../../../db'
import { inventoryItems, inventoryMovements, auditLogs } from '../../../db/schema'
import { requireAdmin } from '../../../utils/auth'

export default defineEventHandler(async (event) => {
  const admin = await requireAdmin(event)
  const id = Number(getRouterParam(event, 'id'))
  if (!id || Number.isNaN(id)) {
    throw createError({ statusCode: 400, statusMessage: 'شناسه کالا نامعتبر است' })
  }

  const item = await db.select().from(inventoryItems).where(eq(inventoryItems.id, id)).get()
  if (!item) {
    throw createError({ statusCode: 404, statusMessage: 'کالا یافت نشد' })
  }

  const used = await db.select({ id: inventoryMovements.id }).from(inventoryMovements).where(eq(inventoryMovements.itemId, id)).get()
  if (used) {
    throw createError({
      statusCode: 400,
      statusMessage: 'این کالا دارای سابقه ورود یا مصرف در انبار است و قابل حذف نیست.'
    })
  }

  await db.delete(inventoryItems).where(eq(inventoryItems.id, id)).run()

  await db.insert(auditLogs).values({
    userId: admin.id,
    action: 'delete_inventory_item',
    entity: 'inventory_items',
    entityId: id,
    details: `حذف کالای انبار: ${item.name}`,
    createdAt: Date.now()
  }).run()

  return { ok: true }
})
