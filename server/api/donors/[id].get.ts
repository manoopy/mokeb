import { defineEventHandler, getRouterParam, getQuery, createError } from 'h3'
import { and, desc, eq } from 'drizzle-orm'
import { db } from '../../db'
import { donors, transactions } from '../../db/schema'
import { requireUser } from '../../utils/auth'

export default defineEventHandler(async (event) => {
  await requireUser(event)
  const id = Number(getRouterParam(event, 'id'))
  if (!id || Number.isNaN(id)) {
    throw createError({ statusCode: 400, statusMessage: 'شناسه متبرع نامعتبر است' })
  }

  const donor = await db.select().from(donors).where(eq(donors.id, id)).get()
  if (!donor) {
    throw createError({ statusCode: 404, statusMessage: 'متبرع یافت نشد' })
  }

  const q = getQuery(event)
  const eventId = q.eventId ? Number(q.eventId) : null

  const conditions = [eq(transactions.donorId, id)]
  if (eventId) conditions.push(eq(transactions.eventId, eventId))

  const history = await db.select().from(transactions).where(and(...conditions)).orderBy(desc(transactions.occurredAt)).all()

  return {
    donor,
    history
  }
})
