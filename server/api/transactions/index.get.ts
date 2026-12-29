import { defineEventHandler, getQuery } from 'h3'
import { and, desc, eq, gte, lte, like, or, type SQL } from 'drizzle-orm'
import { db } from '../../db'
import { transactions, settings, users } from '../../db/schema'
import { requireUser } from '../../utils/auth'
import { toAsciiDigits } from '../../../shared/utils/format'

export default defineEventHandler(async (event) => {
  await requireUser(event)
  const q = getQuery(event)
  const appSettings = await db.select().from(settings).where(eq(settings.id, 1)).get()
  const eventId = q.eventId ? Number(q.eventId) : (appSettings?.activeEventId ?? 1)

  const conditions: SQL[] = [eq(transactions.eventId, eventId)]

  if (q.currency && ['IRR', 'USD', 'IQD'].includes(String(q.currency))) {
    conditions.push(eq(transactions.currency, String(q.currency) as 'IRR' | 'USD' | 'IQD'))
  }
  if (q.direction && ['in', 'out'].includes(String(q.direction))) {
    conditions.push(eq(transactions.direction, String(q.direction) as 'in' | 'out'))
  }
  if (q.category) {
    conditions.push(eq(transactions.category, String(q.category) as typeof transactions.$inferSelect.category))
  }
  if (q.fromDate) {
    conditions.push(gte(transactions.jalaliDate, toAsciiDigits(String(q.fromDate)).trim()))
  }
  if (q.toDate) {
    conditions.push(lte(transactions.jalaliDate, toAsciiDigits(String(q.toDate)).trim()))
  }
  if (q.search && String(q.search).trim()) {
    const term = `%${String(q.search).trim()}%`
    const orCond = or(like(transactions.personName, term), like(transactions.description, term))
    if (orCond) conditions.push(orCond)
  }

  const rows = await db
    .select({
      id: transactions.id,
      eventId: transactions.eventId,
      currency: transactions.currency,
      direction: transactions.direction,
      category: transactions.category,
      amount: transactions.amount,
      personName: transactions.personName,
      donorId: transactions.donorId,
      openAccountId: transactions.openAccountId,
      invoiceId: transactions.invoiceId,
      description: transactions.description,
      occurredAt: transactions.occurredAt,
      jalaliDate: transactions.jalaliDate,
      createdAt: transactions.createdAt,
      createdByName: users.displayName
    })
    .from(transactions)
    .leftJoin(users, eq(transactions.createdById, users.id))
    .where(and(...conditions))
    .orderBy(desc(transactions.occurredAt), desc(transactions.id))
    .all()

  const summary = {
    IRR: { in: 0, out: 0, balance: 0 },
    USD: { in: 0, out: 0, balance: 0 },
    IQD: { in: 0, out: 0, balance: 0 }
  }

  for (const r of rows) {
    const cur = summary[r.currency]
    if (!cur) continue
    if (r.direction === 'in') cur.in += r.amount
    else cur.out += r.amount
    cur.balance = cur.in - cur.out
  }

  return {
    eventId,
    items: rows,
    summary
  }
})
