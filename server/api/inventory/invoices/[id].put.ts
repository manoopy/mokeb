import { defineEventHandler, getRouterParam, readBody, createError } from 'h3'
import { eq } from 'drizzle-orm'
import { db } from '../../../db'
import { inventoryMovements, inventoryItems, openAccounts, transactions, invoices, auditLogs } from '../../../db/schema'
import { requireUser, assertEventMutable } from '../../../utils/auth'
import { parseJalaliDateTimeToMs, getJalaliParts } from '../../../../shared/utils/format'

interface InvoiceLineInput {
  itemId?: number | null
  itemName?: string
  unit?: string
  quantity: number
  unitPrice?: number
  lineTotal?: number
  isInventory?: boolean
}

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const id = Number(getRouterParam(event, 'id'))
  if (!id || Number.isNaN(id)) {
    throw createError({ statusCode: 400, statusMessage: 'شناسه فاکتور نامعتبر است' })
  }

  const existing = await db.select().from(invoices).where(eq(invoices.id, id)).get()
  if (!existing) {
    throw createError({ statusCode: 404, statusMessage: 'فاکتور یافت نشد' })
  }

  await assertEventMutable(existing.eventId, user)

  const body = await readBody<{
    vendorName?: string
    vendorPhone?: string
    currency: 'IRR' | 'USD' | 'IQD'
    paymentStatus: 'paid' | 'unpaid' | 'partial'
    paidNow?: number
    totalPrice?: number
    description?: string
    jalaliDate?: string
    timeStr?: string
    items: InvoiceLineInput[]
  }>(event)

  if (!Array.isArray(body.items) || body.items.length === 0) {
    throw createError({ statusCode: 400, statusMessage: 'حداقل یک ردیف باید در فاکتور ثبت شود' })
  }

  const allItems = await db.select().from(inventoryItems).all()
  const byId = new Map(allItems.map((i) => [i.id, i]))
  const byName = new Map(allItems.map((i) => [i.name.trim(), i]))

  const now = Date.now()
  const validatedLines: Array<{
    itemId: number | null
    name: string
    unit: string
    quantity: number
    unitPrice: number
    lineTotal: number
    isInventory: boolean
  }> = []

  let linesSum = 0

  for (const line of body.items) {
    const qty = Number(line.quantity)
    if (!qty || qty <= 0 || Number.isNaN(qty)) {
      throw createError({ statusCode: 400, statusMessage: 'تعداد/مقدار در همه ردیف‌ها باید بزرگ‌تر از صفر باشد' })
    }

    const unitPrice = Math.max(0, Math.round(Number(line.unitPrice ?? 0)))
    const computedLineTotal = line.lineTotal && line.lineTotal > 0
      ? Math.round(Number(line.lineTotal))
      : Math.round(unitPrice * qty)

    const isInventory = line.isInventory !== false
    let resolvedItemId: number | null = null
    let itemName = line.itemName?.trim() || ''
    let itemUnit = line.unit?.trim() || 'عدد'

    if (line.itemId && byId.has(Number(line.itemId))) {
      const exItem = byId.get(Number(line.itemId))!
      resolvedItemId = exItem.id
      itemName = exItem.name
      itemUnit = exItem.unit
    } else if (itemName) {
      if (isInventory) {
        const exByName = byName.get(itemName)
        if (exByName) {
          resolvedItemId = exByName.id
          itemUnit = exByName.unit
        } else {
          const createdItem = await db.insert(inventoryItems).values({
            name: itemName,
            unit: itemUnit,
            notes: 'ثبت خودکار از ویرایش فاکتور',
            createdAt: now
          }).returning().get()
          resolvedItemId = createdItem.id
          byId.set(createdItem.id, createdItem)
          byName.set(createdItem.name, createdItem)
        }
      }
    } else {
      throw createError({ statusCode: 400, statusMessage: 'نام کالا یا شرح خرج در ردیف فاکتور الزامی است' })
    }

    linesSum += computedLineTotal
    validatedLines.push({
      itemId: resolvedItemId,
      name: itemName,
      unit: itemUnit,
      quantity: qty,
      unitPrice,
      lineTotal: computedLineTotal,
      isInventory
    })
  }

  const invoiceTotal = body.totalPrice && body.totalPrice > 0 ? Math.round(Number(body.totalPrice)) : linesSum
  const vendorName = body.vendorName?.trim() || 'فروشنده / هزینه روزانه'
  const vendorPhone = body.vendorPhone?.trim() || ''
  const currency = body.currency || 'IRR'
  const summaryNames = validatedLines.map((l) => `${l.name} (${l.quantity})`).join('، ')

  const defaultParts = getJalaliParts(existing.occurredAt)
  const { occurredAt, jalaliDate } = body.jalaliDate
    ? parseJalaliDateTimeToMs(body.jalaliDate, body.timeStr || defaultParts.timeStr)
    : { occurredAt: existing.occurredAt, jalaliDate: existing.jalaliDate }

  const paidNowAmount = body.paymentStatus === 'paid'
    ? invoiceTotal
    : body.paymentStatus === 'partial'
      ? Math.max(0, Math.round(Number(body.paidNow ?? 0)))
      : 0

  if (paidNowAmount > invoiceTotal) {
    throw createError({ statusCode: 400, statusMessage: 'مبلغ پرداخت‌شده نمی‌تواند از جمع کل فاکتور بیشتر باشد' })
  }

  // Remove old movements & transactions linked to this invoice
  await db.delete(inventoryMovements).where(eq(inventoryMovements.invoiceId, id)).run()
  await db.delete(transactions).where(eq(transactions.invoiceId, id)).run()

  let openAccountId = existing.openAccountId

  if (body.paymentStatus === 'paid' || invoiceTotal <= 0) {
    if (openAccountId) {
      await db.delete(transactions).where(eq(transactions.openAccountId, openAccountId)).run()
      await db.delete(openAccounts).where(eq(openAccounts.id, openAccountId)).run()
      openAccountId = null
    }
    if (invoiceTotal > 0) {
      await db.insert(transactions).values({
        eventId: existing.eventId,
        currency,
        direction: 'out',
        category: 'daily_expense',
        amount: invoiceTotal,
        personName: vendorName,
        invoiceId: id,
        description: `فاکتور روزانه #${id}: ${summaryNames}`,
        occurredAt,
        jalaliDate,
        createdById: user.id,
        createdAt: now
      }).run()
    }
  } else {
    if (openAccountId) {
      await db.update(openAccounts).set({
        title: `فاکتور #${id}: ${summaryNames.slice(0, 110)}`,
        counterpartyName: vendorName,
        counterpartyPhone: vendorPhone,
        currency,
        totalAmount: invoiceTotal,
        paidAmount: paidNowAmount,
        status: paidNowAmount >= invoiceTotal ? 'settled' : 'open',
        notes: body.description?.trim() || '',
        occurredAt,
        jalaliDate
      }).where(eq(openAccounts.id, openAccountId)).run()
    } else {
      const oa = await db.insert(openAccounts).values({
        eventId: existing.eventId,
        type: 'unpaid_invoice',
        side: 'payable',
        title: `فاکتور #${id}: ${summaryNames.slice(0, 110)}`,
        counterpartyName: vendorName,
        counterpartyPhone: vendorPhone,
        currency,
        totalAmount: invoiceTotal,
        paidAmount: paidNowAmount,
        status: paidNowAmount >= invoiceTotal ? 'settled' : 'open',
        notes: body.description?.trim() || '',
        occurredAt,
        jalaliDate,
        createdById: user.id,
        createdAt: now
      }).returning().get()
      openAccountId = oa.id
    }

    if (paidNowAmount > 0) {
      await db.insert(transactions).values({
        eventId: existing.eventId,
        currency,
        direction: 'out',
        category: 'daily_expense',
        amount: paidNowAmount,
        personName: vendorName,
        openAccountId,
        invoiceId: id,
        description: `پرداخت بخشی از فاکتور #${id}: ${summaryNames}`,
        occurredAt,
        jalaliDate,
        createdById: user.id,
        createdAt: now
      }).run()
    }
  }

  for (const line of validatedLines) {
    if (line.isInventory && line.itemId) {
      await db.insert(inventoryMovements).values({
        eventId: existing.eventId,
        itemId: line.itemId,
        type: 'in',
        quantity: line.quantity,
        unitPrice: line.unitPrice || null,
        totalPrice: line.lineTotal > 0 ? line.lineTotal : null,
        currency: line.lineTotal > 0 ? currency : null,
        vendorName,
        paymentStatus: invoiceTotal > 0 ? body.paymentStatus : 'none',
        openAccountId,
        invoiceId: id,
        description: body.description?.trim() || `فاکتور روزانه #${id} (${vendorName})`,
        occurredAt,
        jalaliDate,
        createdById: user.id,
        createdAt: now
      }).run()
    }
  }

  const updated = await db.update(invoices).set({
    vendorName,
    vendorPhone,
    currency,
    paymentStatus: body.paymentStatus,
    paidNow: paidNowAmount,
    totalAmount: invoiceTotal,
    openAccountId,
    itemsJson: JSON.stringify(validatedLines),
    description: body.description?.trim() || '',
    occurredAt,
    jalaliDate
  }).where(eq(invoices.id, id)).returning().get()

  await db.insert(auditLogs).values({
    userId: user.id,
    action: 'update_invoice',
    entity: 'invoices',
    entityId: id,
    details: `ویرایش فاکتور #${id} (${vendorName}) - جمع: ${invoiceTotal} ${currency}`,
    createdAt: now
  }).run()

  return { ok: true, invoice: updated }
})
