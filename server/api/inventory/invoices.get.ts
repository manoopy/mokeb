import { defineEventHandler, getQuery } from 'h3'
import { desc, eq } from 'drizzle-orm'
import { db } from '../../db'
import { invoices, settings, users } from '../../db/schema'
import { requireUser } from '../../utils/auth'

export default defineEventHandler(async (event) => {
  await requireUser(event)
  const q = getQuery(event)
  const appSettings = await db.select().from(settings).where(eq(settings.id, 1)).get()
  const eventId = q.eventId ? Number(q.eventId) : (appSettings?.activeEventId ?? 1)

  const rows = await db
    .select({
      id: invoices.id,
      eventId: invoices.eventId,
      vendorName: invoices.vendorName,
      vendorPhone: invoices.vendorPhone,
      currency: invoices.currency,
      paymentStatus: invoices.paymentStatus,
      paidNow: invoices.paidNow,
      totalAmount: invoices.totalAmount,
      openAccountId: invoices.openAccountId,
      itemsJson: invoices.itemsJson,
      description: invoices.description,
      occurredAt: invoices.occurredAt,
      jalaliDate: invoices.jalaliDate,
      createdByName: users.displayName
    })
    .from(invoices)
    .leftJoin(users, eq(invoices.createdById, users.id))
    .where(eq(invoices.eventId, eventId))
    .orderBy(desc(invoices.occurredAt), desc(invoices.id))
    .all()

  return rows.map((r) => {
    let items: Array<{ name: string; unit: string; quantity: number; unitPrice: number; lineTotal: number; isInventory: boolean }> = []
    try {
      items = JSON.parse(r.itemsJson)
    } catch {
      items = []
    }
    return { ...r, items }
  })
})
