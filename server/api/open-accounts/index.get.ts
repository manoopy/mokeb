import { defineEventHandler, getQuery } from 'h3'
import { and, desc, eq, type SQL } from 'drizzle-orm'
import { db } from '../../db'
import { openAccounts, events, settings } from '../../db/schema'
import { requireUser } from '../../utils/auth'

export default defineEventHandler(async (event) => {
  await requireUser(event)
  const q = getQuery(event)
  const appSettings = await db.select().from(settings).where(eq(settings.id, 1)).get()
  const eventId = q.eventId && q.eventId !== 'all' ? Number(q.eventId) : (q.eventId === 'all' ? null : (appSettings?.activeEventId ?? 1))

  const conditions: SQL[] = []
  if (eventId) conditions.push(eq(openAccounts.eventId, eventId))
  if (q.type) conditions.push(eq(openAccounts.type, String(q.type) as typeof openAccounts.$inferSelect.type))
  if (q.side && ['receivable', 'payable'].includes(String(q.side))) {
    conditions.push(eq(openAccounts.side, String(q.side) as 'receivable' | 'payable'))
  }
  if (q.currency && ['IRR', 'USD', 'IQD'].includes(String(q.currency))) {
    conditions.push(eq(openAccounts.currency, String(q.currency) as 'IRR' | 'USD' | 'IQD'))
  }
  if (q.status && ['open', 'settled'].includes(String(q.status))) {
    conditions.push(eq(openAccounts.status, String(q.status) as 'open' | 'settled'))
  }

  const baseQuery = db
    .select({
      id: openAccounts.id,
      eventId: openAccounts.eventId,
      eventName: events.name,
      eventYear: events.year,
      type: openAccounts.type,
      side: openAccounts.side,
      title: openAccounts.title,
      counterpartyName: openAccounts.counterpartyName,
      counterpartyPhone: openAccounts.counterpartyPhone,
      currency: openAccounts.currency,
      totalAmount: openAccounts.totalAmount,
      paidAmount: openAccounts.paidAmount,
      status: openAccounts.status,
      dueJalaliDate: openAccounts.dueJalaliDate,
      notes: openAccounts.notes,
      occurredAt: openAccounts.occurredAt,
      jalaliDate: openAccounts.jalaliDate,
      createdById: openAccounts.createdById,
      createdAt: openAccounts.createdAt
    })
    .from(openAccounts)
    .leftJoin(events, eq(openAccounts.eventId, events.id))

  const items = conditions.length > 0
    ? await baseQuery.where(and(...conditions)).orderBy(desc(openAccounts.occurredAt), desc(openAccounts.id)).all()
    : await baseQuery.orderBy(desc(openAccounts.occurredAt), desc(openAccounts.id)).all()

  const summary = {
    receivable: { IRR: 0, USD: 0, IQD: 0 },
    payable: { IRR: 0, USD: 0, IQD: 0 }
  }

  for (const item of items) {
    const remaining = Math.max(0, item.totalAmount - item.paidAmount)
    if (remaining > 0) {
      summary[item.side][item.currency] += remaining
    }
  }

  return { items, summary }
})
