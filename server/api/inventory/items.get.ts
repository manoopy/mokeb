import { defineEventHandler, getQuery } from 'h3'
import { asc, eq } from 'drizzle-orm'
import { db, sqlite } from '../../db'
import { inventoryItems, settings } from '../../db/schema'
import { requireUser } from '../../utils/auth'

export default defineEventHandler(async (event) => {
  await requireUser(event)
  const q = getQuery(event)
  const appSettings = db.select().from(settings).where(eq(settings.id, 1)).get()
  const eventId = q.eventId ? Number(q.eventId) : (appSettings?.activeEventId ?? 1)

  const items = db.select().from(inventoryItems).orderBy(asc(inventoryItems.id)).all()

  const agg = sqlite.prepare(`
    SELECT item_id,
      SUM(CASE WHEN type = 'in' THEN quantity ELSE 0 END) as total_in,
      SUM(CASE WHEN type = 'out' THEN quantity ELSE 0 END) as total_out
    FROM inventory_movements
    WHERE event_id = ?
    GROUP BY item_id
  `).all(eventId) as Array<{ item_id: number; total_in: number; total_out: number }>

  const stockMap = new Map<number, { totalIn: number; totalOut: number; remaining: number }>()
  for (const row of agg) {
    stockMap.set(row.item_id, {
      totalIn: row.total_in ?? 0,
      totalOut: row.total_out ?? 0,
      remaining: (row.total_in ?? 0) - (row.total_out ?? 0)
    })
  }

  return items.map((item) => {
    const s = stockMap.get(item.id) ?? { totalIn: 0, totalOut: 0, remaining: 0 }
    return {
      ...item,
      ...s
    }
  })
})
