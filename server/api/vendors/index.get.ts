import { defineEventHandler, getQuery } from 'h3'
import { desc, eq, and, type SQL } from 'drizzle-orm'
import { db } from '../../db'
import { openAccounts, events, settings } from '../../db/schema'
import { requireUser } from '../../utils/auth'

export default defineEventHandler(async (event) => {
  await requireUser(event)
  const q = getQuery(event)
  const appSettings = await db.select().from(settings).where(eq(settings.id, 1)).get()
  const eventId = q.eventId && q.eventId !== 'all' ? Number(q.eventId) : (q.eventId === 'all' ? null : (appSettings?.activeEventId ?? 1))

  const conditions: SQL[] = [eq(openAccounts.side, 'payable')]
  if (eventId) conditions.push(eq(openAccounts.eventId, eventId))

  const rows = await db
    .select({
      id: openAccounts.id,
      eventId: openAccounts.eventId,
      eventName: events.name,
      eventYear: events.year,
      type: openAccounts.type,
      title: openAccounts.title,
      counterpartyName: openAccounts.counterpartyName,
      counterpartyPhone: openAccounts.counterpartyPhone,
      currency: openAccounts.currency,
      totalAmount: openAccounts.totalAmount,
      paidAmount: openAccounts.paidAmount,
      status: openAccounts.status,
      occurredAt: openAccounts.occurredAt,
      jalaliDate: openAccounts.jalaliDate
    })
    .from(openAccounts)
    .leftJoin(events, eq(openAccounts.eventId, events.id))
    .where(and(...conditions))
    .orderBy(desc(openAccounts.occurredAt), desc(openAccounts.id))
    .all()

  type CurrencyTotals = { total: number; paid: number; remaining: number }
  const vendorMap = new Map<string, {
    name: string
    phone: string
    invoiceCount: number
    openCount: number
    totals: Record<'IRR' | 'USD' | 'IQD', CurrencyTotals>
    accounts: typeof rows
  }>()

  for (const r of rows) {
    const key = r.counterpartyName.trim()
    if (!vendorMap.has(key)) {
      vendorMap.set(key, {
        name: key,
        phone: r.counterpartyPhone || '',
        invoiceCount: 0,
        openCount: 0,
        totals: {
          IRR: { total: 0, paid: 0, remaining: 0 },
          USD: { total: 0, paid: 0, remaining: 0 },
          IQD: { total: 0, paid: 0, remaining: 0 }
        },
        accounts: []
      })
    }
    const v = vendorMap.get(key)!
    if (!v.phone && r.counterpartyPhone) v.phone = r.counterpartyPhone
    v.invoiceCount += 1
    const rem = Math.max(0, r.totalAmount - r.paidAmount)
    if (rem > 0) v.openCount += 1
    v.totals[r.currency].total += r.totalAmount
    v.totals[r.currency].paid += r.paidAmount
    v.totals[r.currency].remaining += rem
    v.accounts.push(r)
  }

  return Array.from(vendorMap.values())
})
