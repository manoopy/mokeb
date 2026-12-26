import { defineEventHandler, getQuery } from 'h3'
import { desc, eq } from 'drizzle-orm'
import { db, libsqlClient } from '../../db'
import { donors, settings } from '../../db/schema'
import { requireUser } from '../../utils/auth'

export default defineEventHandler(async (event) => {
  await requireUser(event)
  const q = getQuery(event)
  const appSettings = await db.select().from(settings).where(eq(settings.id, 1)).get()
  const eventId = q.eventId ? Number(q.eventId) : (appSettings?.activeEventId ?? 1)

  const allDonors = await db.select().from(donors).orderBy(desc(donors.id)).all()

  const aggRes = await libsqlClient.execute({
    sql: `SELECT donor_id, currency, COUNT(*) as cnt, SUM(amount) as total
          FROM transactions
          WHERE donor_id IS NOT NULL AND event_id = ? AND direction = 'in'
          GROUP BY donor_id, currency`,
    args: [eventId]
  })

  const map = new Map<number, { count: number; IRR: number; USD: number; IQD: number }>()
  for (const r of aggRes.rows) {
    const donorId = Number(r.donor_id)
    const currency = String(r.currency) as 'IRR' | 'USD' | 'IQD'
    if (!map.has(donorId)) {
      map.set(donorId, { count: 0, IRR: 0, USD: 0, IQD: 0 })
    }
    const entry = map.get(donorId)!
    entry.count += Number(r.cnt ?? 0)
    entry[currency] += Number(r.total ?? 0)
  }

  return allDonors.map((d) => ({
    ...d,
    stats: map.get(d.id) ?? { count: 0, IRR: 0, USD: 0, IQD: 0 }
  }))
})
