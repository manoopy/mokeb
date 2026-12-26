import { defineEventHandler, setHeader } from 'h3'
import { db } from '../../db'
import { settings, events, donors, openAccounts, transactions, inventoryItems, inventoryMovements, auditLogs } from '../../db/schema'
import { requireAdmin } from '../../utils/auth'

export default defineEventHandler(async (event) => {
  await requireAdmin(event)

  const backup = {
    exportedAt: new Date().toISOString(),
    settings: await db.select().from(settings).all(),
    events: await db.select().from(events).all(),
    donors: await db.select().from(donors).all(),
    openAccounts: await db.select().from(openAccounts).all(),
    transactions: await db.select().from(transactions).all(),
    inventoryItems: await db.select().from(inventoryItems).all(),
    inventoryMovements: await db.select().from(inventoryMovements).all(),
    auditLogs: await db.select().from(auditLogs).all()
  }

  const dateTag = new Date().toISOString().slice(0, 10)
  setHeader(event, 'Content-Type', 'application/json; charset=utf-8')
  setHeader(event, 'Content-Disposition', `attachment; filename="mokeb-backup-${dateTag}.json"`)
  return JSON.stringify(backup, null, 2)
})
