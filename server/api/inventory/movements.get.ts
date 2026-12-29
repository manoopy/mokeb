import { defineEventHandler, getQuery } from 'h3'
import { and, desc, eq, type SQL } from 'drizzle-orm'
import { db } from '../../db'
import { inventoryMovements, inventoryItems, settings, users } from '../../db/schema'
import { requireUser } from '../../utils/auth'

export default defineEventHandler(async (event) => {
  await requireUser(event)
  const q = getQuery(event)
  const appSettings = await db.select().from(settings).where(eq(settings.id, 1)).get()
  const eventId = q.eventId ? Number(q.eventId) : (appSettings?.activeEventId ?? 1)

  const conditions: SQL[] = [eq(inventoryMovements.eventId, eventId)]
  if (q.itemId) conditions.push(eq(inventoryMovements.itemId, Number(q.itemId)))
  if (q.type && ['in', 'out'].includes(String(q.type))) {
    conditions.push(eq(inventoryMovements.type, String(q.type) as 'in' | 'out'))
  }

  return await db
    .select({
      id: inventoryMovements.id,
      eventId: inventoryMovements.eventId,
      itemId: inventoryMovements.itemId,
      itemName: inventoryItems.name,
      itemUnit: inventoryItems.unit,
      type: inventoryMovements.type,
      quantity: inventoryMovements.quantity,
      unitPrice: inventoryMovements.unitPrice,
      totalPrice: inventoryMovements.totalPrice,
      currency: inventoryMovements.currency,
      vendorName: inventoryMovements.vendorName,
      paymentStatus: inventoryMovements.paymentStatus,
      openAccountId: inventoryMovements.openAccountId,
      invoiceId: inventoryMovements.invoiceId,
      description: inventoryMovements.description,
      occurredAt: inventoryMovements.occurredAt,
      jalaliDate: inventoryMovements.jalaliDate,
      createdByName: users.displayName
    })
    .from(inventoryMovements)
    .innerJoin(inventoryItems, eq(inventoryMovements.itemId, inventoryItems.id))
    .leftJoin(users, eq(inventoryMovements.createdById, users.id))
    .where(and(...conditions))
    .orderBy(desc(inventoryMovements.occurredAt), desc(inventoryMovements.id))
    .all()
})
