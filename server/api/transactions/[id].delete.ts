import { defineEventHandler, getRouterParam, createError } from 'h3'
import { eq } from 'drizzle-orm'
import { db } from '../../db'
import { transactions, openAccounts, auditLogs } from '../../db/schema'
import { requireAdmin, assertEventMutable } from '../../utils/auth'

export default defineEventHandler(async (event) => {
  const admin = await requireAdmin(event)
  const id = Number(getRouterParam(event, 'id'))
  if (!id || Number.isNaN(id)) {
    throw createError({ statusCode: 400, statusMessage: 'شناسه تراکنش نامعتبر است' })
  }

  const tx = await db.select().from(transactions).where(eq(transactions.id, id)).get()
  if (!tx) {
    throw createError({ statusCode: 404, statusMessage: 'تراکنش یافت نشد' })
  }

  await assertEventMutable(tx.eventId, admin)

  if (tx.invoiceId) {
    throw createError({
      statusCode: 400,
      statusMessage: `این تراکنش مربوط به فاکتور شماره #${tx.invoiceId} است. برای ویرایش یا حذف آن، از صفحه «فاکتور خرید و خرج روزانه» اقدام کنید.`
    })
  }

  if (tx.openAccountId && (tx.category === 'loan_given' || tx.category === 'loan_received')) {
    throw createError({
      statusCode: 400,
      statusMessage: 'این تراکنش مربوط به ثبت قرض است. برای حذف یا ویرایش آن، از صفحه «اقساط، قرض و نسیه» اقدام کنید.'
    })
  }

  // If linked to an open account, roll back paidAmount
  if (tx.openAccountId) {
    const oa = await db.select().from(openAccounts).where(eq(openAccounts.id, tx.openAccountId)).get()
    if (oa) {
      const nextPaid = Math.max(0, oa.paidAmount - tx.amount)
      await db.update(openAccounts).set({
        paidAmount: nextPaid,
        status: nextPaid >= oa.totalAmount ? 'settled' : 'open'
      }).where(eq(openAccounts.id, oa.id)).run()
    }
  }

  await db.delete(transactions).where(eq(transactions.id, id)).run()

  await db.insert(auditLogs).values({
    userId: admin.id,
    action: 'delete_transaction',
    entity: 'transactions',
    entityId: id,
    details: `حذف تراکنش ${tx.amount} ${tx.currency} (${tx.personName})`,
    createdAt: Date.now()
  }).run()

  return { ok: true }
})
