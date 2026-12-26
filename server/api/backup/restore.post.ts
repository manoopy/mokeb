import { defineEventHandler, readBody, createError } from 'h3'
import { db, libsqlClient } from '../../db'
import { settings, events, donors, openAccounts, transactions, inventoryItems, inventoryMovements, auditLogs } from '../../db/schema'
import { requireAdmin } from '../../utils/auth'

interface BackupPayload {
  settings?: Array<typeof settings.$inferInsert>
  events?: Array<typeof events.$inferInsert>
  donors?: Array<typeof donors.$inferInsert>
  openAccounts?: Array<typeof openAccounts.$inferInsert>
  transactions?: Array<typeof transactions.$inferInsert>
  inventoryItems?: Array<typeof inventoryItems.$inferInsert>
  inventoryMovements?: Array<typeof inventoryMovements.$inferInsert>
}

export default defineEventHandler(async (event) => {
  const admin = await requireAdmin(event)
  const body = await readBody<BackupPayload>(event)

  if (!body || !Array.isArray(body.events) || !Array.isArray(body.transactions)) {
    throw createError({ statusCode: 400, statusMessage: 'فرمت فایل پشتیبان نامعتبر است' })
  }

  // Clear tables in child-to-parent order
  await libsqlClient.execute('DELETE FROM inventory_movements')
  await libsqlClient.execute('DELETE FROM transactions')
  await libsqlClient.execute('DELETE FROM open_accounts')
  await libsqlClient.execute('DELETE FROM donors')
  await libsqlClient.execute('DELETE FROM inventory_items')
  await libsqlClient.execute('DELETE FROM events')
  await libsqlClient.execute('DELETE FROM settings')

  if (body.events?.length) {
    for (const row of body.events) {
      await db.insert(events).values(row).run()
    }
  }
  if (body.settings?.length) {
    for (const row of body.settings) {
      await db.insert(settings).values(row).run()
    }
  }
  if (body.donors?.length) {
    for (const row of body.donors) {
      await db.insert(donors).values(row).run()
    }
  }
  if (body.inventoryItems?.length) {
    for (const row of body.inventoryItems) {
      await db.insert(inventoryItems).values(row).run()
    }
  }
  if (body.openAccounts?.length) {
    for (const row of body.openAccounts) {
      await db.insert(openAccounts).values(row).run()
    }
  }
  if (body.transactions?.length) {
    for (const row of body.transactions) {
      await db.insert(transactions).values(row).run()
    }
  }
  if (body.inventoryMovements?.length) {
    for (const row of body.inventoryMovements) {
      await db.insert(inventoryMovements).values(row).run()
    }
  }

  await db.insert(auditLogs).values({
    userId: admin.id,
    action: 'restore_backup',
    entity: 'backup',
    entityId: null,
    details: 'بازگردانی کامل اطلاعات از فایل پشتیبان JSON',
    createdAt: Date.now()
  }).run()

  return { ok: true }
})
