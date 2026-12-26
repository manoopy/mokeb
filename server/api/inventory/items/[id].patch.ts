import { defineEventHandler, getRouterParam, readBody, createError } from 'h3'
import { eq } from 'drizzle-orm'
import { db } from '../../../db'
import { inventoryItems, auditLogs } from '../../../db/schema'
import { requireUser } from '../../../utils/auth'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const id = Number(getRouterParam(event, 'id'))
  if (!id || Number.isNaN(id)) {
    throw createError({ statusCode: 400, statusMessage: 'شناسه کالا نامعتبر است' })
  }

  const existing = await db.select().from(inventoryItems).where(eq(inventoryItems.id, id)).get()
  if (!existing) {
    throw createError({ statusCode: 404, statusMessage: 'کالا یافت نشد' })
  }

  const body = await readBody<{ name?: string; unit?: string; notes?: string }>(event)
  const name = body?.name?.trim()
  if (!name) {
    throw createError({ statusCode: 400, statusMessage: 'نام کالا الزامی است' })
  }

  const updated = await db.update(inventoryItems).set({
    name,
    unit: body.unit?.trim() || existing.unit,
    notes: body.notes?.trim() ?? existing.notes
  }).where(eq(inventoryItems.id, id)).returning().get()

  await db.insert(auditLogs).values({
    userId: user.id,
    action: 'update_inventory_item',
    entity: 'inventory_items',
    entityId: id,
    details: `ویرایش کالا: ${name}`,
    createdAt: Date.now()
  }).run()

  return updated
})
