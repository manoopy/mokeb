import { defineEventHandler, getRouterParam, createError } from 'h3'
import { desc, eq } from 'drizzle-orm'
import { db } from '../../db'
import { openAccounts, transactions } from '../../db/schema'
import { requireUser } from '../../utils/auth'

export default defineEventHandler(async (event) => {
  await requireUser(event)
  const id = Number(getRouterParam(event, 'id'))
  if (!id || Number.isNaN(id)) {
    throw createError({ statusCode: 400, statusMessage: 'شناسه حساب نامعتبر است' })
  }

  const account = await db.select().from(openAccounts).where(eq(openAccounts.id, id)).get()
  if (!account) {
    throw createError({ statusCode: 404, statusMessage: 'حساب باز یافت نشد' })
  }

  const payments = await db
    .select()
    .from(transactions)
    .where(eq(transactions.openAccountId, id))
    .orderBy(desc(transactions.occurredAt), desc(transactions.id))
    .all()

  return {
    account,
    payments
  }
})
