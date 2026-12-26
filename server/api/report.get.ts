import { defineEventHandler, getQuery } from 'h3'
import { desc, eq } from 'drizzle-orm'
import { db, libsqlClient } from '../db'
import { events, openAccounts, settings } from '../db/schema'
import { requireUser } from '../utils/auth'

export default defineEventHandler(async (event) => {
  await requireUser(event)
  const q = getQuery(event)
  const appSettings = await db.select().from(settings).where(eq(settings.id, 1)).get()
  const eventId = q.eventId ? Number(q.eventId) : (appSettings?.activeEventId ?? 1)

  const ev = await db.select().from(events).where(eq(events.id, eventId)).get()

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

  const donorRes = await libsqlClient.execute({
    sql: `SELECT d.id, d.name, t.currency, COUNT(*) as cnt, SUM(t.amount) as total
          FROM transactions t
          INNER JOIN donors d ON d.id = t.donor_id
          WHERE t.event_id = ? AND t.direction = 'in'
          GROUP BY d.id, d.name, t.currency`,
    args: [eventId]
  })

  const donorMap = new Map<number, { id: number; name: string; count: number; IRR: number; USD: number; IQD: number }>()
  for (const r of donorRes.rows) {
    const id = Number(r.id)
    if (!donorMap.has(id)) {
      donorMap.set(id, { id, name: String(r.name), count: 0, IRR: 0, USD: 0, IQD: 0 })
    }
    const entry = donorMap.get(id)!
    entry.count += Number(r.cnt ?? 0)
    entry[String(r.currency) as 'IRR' | 'USD' | 'IQD'] += Number(r.total ?? 0)
  }

  const eventOpenAccounts = await db
    .select()
    .from(openAccounts)
    .where(eq(openAccounts.eventId, eventId))
    .orderBy(desc(openAccounts.occurredAt))
    .all()

  const stockRes = await libsqlClient.execute({
    sql: `SELECT i.id, i.name, i.unit,
            COALESCE(SUM(CASE WHEN m.type = 'in' THEN m.quantity ELSE 0 END), 0) as total_in,
            COALESCE(SUM(CASE WHEN m.type = 'out' THEN m.quantity ELSE 0 END), 0) as total_out,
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
    totalIn: Number(r.total_in ?? 0),
    totalOut: Number(r.total_out ?? 0),
    remaining: Number(r.remaining ?? 0)
  }))

  return {
    event: ev,
    balances,
    donors: Array.from(donorMap.values()),
    openAccounts: eventOpenAccounts,
    stockRows
  }
})
