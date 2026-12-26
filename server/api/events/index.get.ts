import { defineEventHandler } from 'h3'
import { desc } from 'drizzle-orm'
import { db } from '../../db'
import { events } from '../../db/schema'
import { requireUser } from '../../utils/auth'

export default defineEventHandler(async (event) => {
  await requireUser(event)
  return await db.select().from(events).orderBy(desc(events.id)).all()
})
