import { defineEventHandler, getQuery } from 'h3'
import { asc, eq } from 'drizzle-orm'
import { db, libsqlClient } from '../../db'
import { inventoryItems, settings } from '../../db/schema'
import { requireUser } from '../../utils/auth'

export default defineEventHandler(async (event) => {
  await requireUser(event)
  const q = getQuery(event)
  const appSettings = await db.select().from(settings).where(eq(settings.id, 1)).get()
  const eventId = q.eventId ? Number(q.eventId) : (appSettings?.activeEventId ?? 1)

  const items = await db.select().from(inventoryItems).orderBy(asc(inventoryItems.id)).all()

  const aggRes = await libsqlClient.execute({
    sql: `SELECT item_id,
            SUM(CASE WHEN type = 'in' THEN quantity ELSE 0 END) as total_in,
            SUM(CASE WHEN type = 'out' THEN quantity ELSE 0 END) as total_out
          FROM inventory_movements
          WHERE event_id = ?
          GROUP BY item_id`,
    args: [eventId]
  })

  const stockMap = new Map<number, { totalIn: number; totalOut: number; remaining: number }>()
  for (const row of aggRes.rows) {
    const totalIn = Number(row.total_in ?? 0)
    const totalOut = Number(row.total_out ?? 0)
    stockMap.set(Number(row.item_id), {
      totalIn,
      totalOut,
      remaining: totalIn - totalOut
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
