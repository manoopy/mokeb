import { defineEventHandler, readBody, createError } from 'h3'
import { eq } from 'drizzle-orm'
import { db } from '../../db'
import { inventoryItems, auditLogs } from '../../db/schema'
import { requireUser } from '../../utils/auth'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const body = await readBody<{ name?: string; unit?: string; notes?: string }>(event)
  const name = body?.name?.trim()
  const unit = body?.unit?.trim() || 'کیلوگرم'

  if (!name) {
    throw createError({ statusCode: 400, statusMessage: 'نام کالا الزامی است' })
  }

  const existing = await db.select().from(inventoryItems).where(eq(inventoryItems.name, name)).get()
  if (existing) {
    throw createError({ statusCode: 409, statusMessage: 'این کالا قبلاً ثبت شده است' })
  }

  const now = Date.now()
  const created = await db.insert(inventoryItems).values({
    name,
    unit,
    notes: body.notes?.trim() || '',
    createdAt: now
  }).returning().get()

  await db.insert(auditLogs).values({
    userId: user.id,
    action: 'create_inventory_item',
    entity: 'inventory_items',
    entityId: created.id,
    details: `تعریف کالای جدید: ${name} (${unit})`,
    createdAt: now
  }).run()

  return created
})
