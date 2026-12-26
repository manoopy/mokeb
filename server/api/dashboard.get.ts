import { defineEventHandler, getQuery } from 'h3'
import { desc, eq } from 'drizzle-orm'
import { db, libsqlClient } from '../db'
import { transactions, openAccounts, settings } from '../db/schema'
import { requireUser } from '../utils/auth'
import { getJalaliParts } from '../../shared/utils/format'

export default defineEventHandler(async (event) => {
  await requireUser(event)
  const q = getQuery(event)
  const appSettings = await db.select().from(settings).where(eq(settings.id, 1)).get()
  const eventId = q.eventId ? Number(q.eventId) : (appSettings?.activeEventId ?? 1)

  const txAggRes = await libsqlClient.execute({
    sql: `SELECT currency, direction, COALESCE(SUM(amount), 0) as total
          FROM transactions
          WHERE event_id = ?
          GROUP BY currency, direction`,
    args: [eventId]
  })

  const balances = {
    IRR: { in: 0, out: 0, balance: 0 },
    USD: { in: 0, out: 0, balance: 0 },
    IQD: { in: 0, out: 0, balance: 0 }
  }
  for (const row of txAggRes.rows) {
    const currency = String(row.currency) as 'IRR' | 'USD' | 'IQD'
    const direction = String(row.direction) as 'in' | 'out'
    balances[currency][direction] = Number(row.total ?? 0)
    balances[currency].balance = balances[currency].in - balances[currency].out
  }

  const openRows = await db.select().from(openAccounts).where(eq(openAccounts.status, 'open')).all()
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

  const recentTransactions = await db
    .select()
    .from(transactions)
    .where(eq(transactions.eventId, eventId))
    .orderBy(desc(transactions.occurredAt), desc(transactions.id))
    .limit(10)
    .all()

  const stockRes = await libsqlClient.execute({
    sql: `SELECT i.id, i.name, i.unit,
            COALESCE(SUM(CASE WHEN m.type = 'in' THEN m.quantity ELSE -m.quantity END), 0) as remaining
          FROM inventory_items i
          LEFT JOIN inventory_movements m ON m.item_id = i.id AND m.event_id = ?
          GROUP BY i.id
          ORDER BY i.id ASC`,
    args: [eventId]
  })

  const stockRows = stockRes.rows.map((r) => ({
    id: Number(r.id),
    name: String(r.name),
    unit: String(r.unit),
    remaining: Number(r.remaining ?? 0)
  }))

  const todayJalali = getJalaliParts(Date.now()).jalaliDate
  const dueAlerts = openRows
    .filter((oa) => oa.dueJalaliDate && oa.dueJalaliDate <= todayJalali && oa.totalAmount > oa.paidAmount)
    .map((oa) => ({
      id: oa.id,
      title: oa.title,
      counterpartyName: oa.counterpartyName,
      side: oa.side,
      currency: oa.currency,
      remaining: oa.totalAmount - oa.paidAmount,
      dueJalaliDate: oa.dueJalaliDate!
    }))

  return {
    eventId,
    balances,
    openSummary,
    dueAlerts,
    recentTransactions,
    stockRows
  }
})
