import { defineEventHandler, getRouterParam, createError } from 'h3'
import { eq } from 'drizzle-orm'
import { db } from '../../../db'
import { inventoryMovements, openAccounts, transactions, invoices, auditLogs } from '../../../db/schema'
import { requireAdmin, assertEventMutable } from '../../../utils/auth'

export default defineEventHandler(async (event) => {
  const admin = await requireAdmin(event)
  const id = Number(getRouterParam(event, 'id'))
  if (!id || Number.isNaN(id)) {
    throw createError({ statusCode: 400, statusMessage: 'شناسه فاکتور نامعتبر است' })
  }

  const existing = await db.select().from(invoices).where(eq(invoices.id, id)).get()
  if (!existing) {
    throw createError({ statusCode: 404, statusMessage: 'فاکتور یافت نشد' })
  }

  await assertEventMutable(existing.eventId, admin)

  await db.delete(inventoryMovements).where(eq(inventoryMovements.invoiceId, id)).run()
  await db.delete(transactions).where(eq(transactions.invoiceId, id)).run()

  if (existing.openAccountId) {
    await db.delete(inventoryMovements).where(eq(inventoryMovements.openAccountId, existing.openAccountId)).run()
    await db.delete(transactions).where(eq(transactions.openAccountId, existing.openAccountId)).run()
  }

  // Delete invoice BEFORE openAccounts to satisfy foreign key invoices.open_account_id -> open_accounts.id
  await db.delete(invoices).where(eq(invoices.id, id)).run()

  if (existing.openAccountId) {
    await db.delete(openAccounts).where(eq(openAccounts.id, existing.openAccountId)).run()
  }

  await db.insert(auditLogs).values({
    userId: admin.id,
    action: 'delete_invoice',
    entity: 'invoices',
    entityId: id,
    details: `حذف کامل فاکتور #${id} (${existing.vendorName} - ${existing.totalAmount} ${existing.currency})`,
    createdAt: Date.now()
  }).run()

  return { ok: true }
})
