import { defineEventHandler, getQuery } from 'h3'
import { desc, eq } from 'drizzle-orm'
import { db, sqlite } from '../../db'
import { donors, settings } from '../../db/schema'
import { requireUser } from '../../utils/auth'

export default defineEventHandler(async (event) => {
  await requireUser(event)
  const q = getQuery(event)
  const appSettings = db.select().from(settings).where(eq(settings.id, 1)).get()
  const eventId = q.eventId ? Number(q.eventId) : (appSettings?.activeEventId ?? 1)

  const allDonors = db.select().from(donors).orderBy(desc(donors.id)).all()

  const aggRows = sqlite.prepare(`
    SELECT donor_id, currency, COUNT(*) as cnt, SUM(amount) as total
    FROM transactions
    WHERE donor_id IS NOT NULL AND event_id = ? AND direction = 'in'
    GROUP BY donor_id, currency
  `).all(eventId) as Array<{ donor_id: number; currency: 'IRR' | 'USD' | 'IQD'; cnt: number; total: number }>

  const map = new Map<number, { count: number; IRR: number; USD: number; IQD: number }>()
  for (const r of aggRows) {
    if (!map.has(r.donor_id)) {
      map.set(r.donor_id, { count: 0, IRR: 0, USD: 0, IQD: 0 })
    }
    const entry = map.get(r.donor_id)!
    entry.count += r.cnt
    entry[r.currency] += r.total
  }

  return allDonors.map((d) => ({
    ...d,
    stats: map.get(d.id) ?? { count: 0, IRR: 0, USD: 0, IQD: 0 }
  }))
})
