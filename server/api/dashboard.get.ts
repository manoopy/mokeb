import { defineEventHandler, getQuery } from 'h3'
import { desc, eq } from 'drizzle-orm'
import { db, sqlite } from '../db'
import { transactions, openAccounts, settings } from '../db/schema'
import { requireUser } from '../utils/auth'

export default defineEventHandler(async (event) => {
  await requireUser(event)
  const q = getQuery(event)
  const appSettings = db.select().from(settings).where(eq(settings.id, 1)).get()
  const eventId = q.eventId ? Number(q.eventId) : (appSettings?.activeEventId ?? 1)

  const txAgg = sqlite.prepare(`
    SELECT currency, direction, COALESCE(SUM(amount), 0) as total
    FROM transactions
    WHERE event_id = ?
    GROUP BY currency, direction
  `).all(eventId) as Array<{ currency: 'IRR' | 'USD' | 'IQD'; direction: 'in' | 'out'; total: number }>

  const balances = {
    IRR: { in: 0, out: 0, balance: 0 },
    USD: { in: 0, out: 0, balance: 0 },
    IQD: { in: 0, out: 0, balance: 0 }
  }
  for (const row of txAgg) {
    balances[row.currency][row.direction] = row.total
    balances[row.currency].balance = balances[row.currency].in - balances[row.currency].out
  }

  const openRows = db.select().from(openAccounts).where(eq(openAccounts.status, 'open')).all()
  const openSummary = {
    receivableCount: 0,
    payableCount: 0,
    receivable: { IRR: 0, USD: 0, IQD: 0 },
    payable: { IRR: 0, USD: 0, IQD: 0 }
  }
  for (const oa of openRows) {
    const rem = Math.max(0, oa.totalAmount - oa.paidAmount)
    if (rem <= 0) continue
    if (oa.side === 'receivable') {
      openSummary.receivableCount += 1
      openSummary.receivable[oa.currency] += rem
    } else {
      openSummary.payableCount += 1
      openSummary.payable[oa.currency] += rem
    }
  }

  const recentTransactions = db
    .select()
    .from(transactions)
    .where(eq(transactions.eventId, eventId))
    .orderBy(desc(transactions.occurredAt), desc(transactions.id))
    .limit(10)
    .all()

  const stockRows = sqlite.prepare(`
    SELECT i.id, i.name, i.unit,
      COALESCE(SUM(CASE WHEN m.type = 'in' THEN m.quantity ELSE -m.quantity END), 0) as remaining
    FROM inventory_items i
    LEFT JOIN inventory_movements m ON m.item_id = i.id AND m.event_id = ?
    GROUP BY i.id
    ORDER BY i.id ASC
  `).all(eventId) as Array<{ id: number; name: string; unit: string; remaining: number }>

  return {
    eventId,
    balances,
    openSummary,
    recentTransactions,
    stockRows
  }
})
