import { defineEventHandler, getRouterParam, createError } from 'h3'
import { eq } from 'drizzle-orm'
import { db } from '../../db'
import { openAccounts, transactions, invoices, inventoryMovements, auditLogs } from '../../db/schema'
import { requireAdmin, assertEventMutable } from '../../utils/auth'

export default defineEventHandler(async (event) => {
  const admin = await requireAdmin(event)
  const id = Number(getRouterParam(event, 'id'))
  if (!id || Number.isNaN(id)) {
    throw createError({ statusCode: 400, statusMessage: 'شناسه پرونده نامعتبر است' })
  }

  const existing = await db.select().from(openAccounts).where(eq(openAccounts.id, id)).get()
  if (!existing) {
    throw createError({ statusCode: 404, statusMessage: 'پرونده یافت نشد' })
  }

  await assertEventMutable(existing.eventId, admin)

  const linkedInvoice = await db.select().from(invoices).where(eq(invoices.openAccountId, id)).get()
  if (linkedInvoice) {
    throw createError({
      statusCode: 400,
      statusMessage: `این بدهی مربوط به فاکتور شماره #${linkedInvoice.id} است. برای حذف آن، از صفحه «فاکتور خرید و خرج روزانه» اقدام کنید.`
    })
  }

  await db.delete(inventoryMovements).where(eq(inventoryMovements.openAccountId, id)).run()
  await db.delete(transactions).where(eq(transactions.openAccountId, id)).run()
  await db.delete(openAccounts).where(eq(openAccounts.id, id)).run()

  await db.insert(auditLogs).values({
    userId: admin.id,
    action: 'delete_open_account',
    entity: 'open_accounts',
    entityId: id,
    details: `حذف پرونده: ${existing.title} (${existing.counterpartyName})`,
    createdAt: Date.now()
  }).run()

  return { ok: true }
})
