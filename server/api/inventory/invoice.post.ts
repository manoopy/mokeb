import { defineEventHandler, readBody, createError } from 'h3'
import { eq } from 'drizzle-orm'
import { db } from '../../db'
import { inventoryMovements, inventoryItems, openAccounts, transactions, invoices, settings, auditLogs } from '../../db/schema'
import { requireUser, assertEventMutable } from '../../utils/auth'
import { parseJalaliDateTimeToMs, getJalaliParts } from '../../../shared/utils/format'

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
  const body = await readBody<{
    eventId?: number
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

  const appSettings = await db.select().from(settings).where(eq(settings.id, 1)).get()
  const eventId = body.eventId || appSettings?.activeEventId
  if (!eventId) {
    throw createError({ statusCode: 400, statusMessage: 'مراسم فعال مشخص نیست' })
  }
  await assertEventMutable(eventId, user)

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
      const existing = byId.get(Number(line.itemId))!
      resolvedItemId = existing.id
      itemName = existing.name
      itemUnit = existing.unit
    } else if (itemName) {
      if (isInventory) {
        const existingByName = byName.get(itemName)
        if (existingByName) {
          resolvedItemId = existingByName.id
          itemUnit = existingByName.unit
        } else {
          const createdItem = await db.insert(inventoryItems).values({
            name: itemName,
            unit: itemUnit,
            notes: 'ثبت خودکار از فاکتور روزانه',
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

  const defaultParts = getJalaliParts(now)
  const { occurredAt, jalaliDate } = body.jalaliDate
    ? parseJalaliDateTimeToMs(body.jalaliDate, body.timeStr || defaultParts.timeStr)
    : { occurredAt: now, jalaliDate: defaultParts.jalaliDate }

  const savedInvoice = await db.insert(invoices).values({
    eventId,
    vendorName,
    vendorPhone,
    currency,
    paymentStatus: body.paymentStatus,
    paidNow: 0,
    totalAmount: invoiceTotal,
    openAccountId: null,
    itemsJson: JSON.stringify(validatedLines),
    description: body.description?.trim() || '',
    occurredAt,
    jalaliDate,
    createdById: user.id,
    createdAt: now
  }).returning().get()

  let openAccountId: number | null = null
  let paidNowAmount = 0

  if (invoiceTotal > 0) {
    if (body.paymentStatus === 'paid') {
      paidNowAmount = invoiceTotal
      await db.insert(transactions).values({
        eventId,
        currency,
        direction: 'out',
        category: 'daily_expense',
        amount: invoiceTotal,
        personName: vendorName,
        invoiceId: savedInvoice.id,
        description: `فاکتور روزانه #${savedInvoice.id}: ${summaryNames}`,
        occurredAt,
        jalaliDate,
        createdById: user.id,
        createdAt: now
      }).run()
    } else if (body.paymentStatus === 'unpaid' || body.paymentStatus === 'partial') {
      const paidNow = body.paymentStatus === 'partial' ? Math.max(0, Math.round(Number(body.paidNow ?? 0))) : 0
      paidNowAmount = paidNow
      if (paidNow > invoiceTotal) {
        await db.delete(invoices).where(eq(invoices.id, savedInvoice.id)).run()
        throw createError({ statusCode: 400, statusMessage: 'مبلغ پرداخت‌شده نمی‌تواند از جمع کل فاکتور بیشتر باشد' })
      }
      const oa = await db.insert(openAccounts).values({
        eventId,
        type: 'unpaid_invoice',
        side: 'payable',
        title: `فاکتور #${savedInvoice.id}: ${summaryNames.slice(0, 110)}`,
        counterpartyName: vendorName,
        counterpartyPhone: vendorPhone,
        currency,
        totalAmount: invoiceTotal,
        paidAmount: paidNow,
        status: paidNow >= invoiceTotal ? 'settled' : 'open',
        notes: body.description?.trim() || '',
        occurredAt,
        jalaliDate,
        createdById: user.id,
        createdAt: now
      }).returning().get()
      openAccountId = oa.id

      if (paidNow > 0) {
        await db.insert(transactions).values({
          eventId,
          currency,
          direction: 'out',
          category: 'daily_expense',
          amount: paidNow,
          personName: vendorName,
          openAccountId: oa.id,
          invoiceId: savedInvoice.id,
          description: `پرداخت بخشی از فاکتور #${savedInvoice.id}: ${summaryNames}`,
          occurredAt,
          jalaliDate,
          createdById: user.id,
          createdAt: now
        }).run()
      }
    }
  }

  for (const line of validatedLines) {
    if (line.isInventory && line.itemId) {
      await db.insert(inventoryMovements).values({
        eventId,
        itemId: line.itemId,
        type: 'in',
        quantity: line.quantity,
        unitPrice: line.unitPrice || null,
        totalPrice: line.lineTotal > 0 ? line.lineTotal : null,
        currency: line.lineTotal > 0 ? currency : null,
        vendorName,
        paymentStatus: invoiceTotal > 0 ? body.paymentStatus : 'none',
        openAccountId,
        invoiceId: savedInvoice.id,
        description: body.description?.trim() || `فاکتور روزانه #${savedInvoice.id} (${vendorName})`,
        occurredAt,
        jalaliDate,
        createdById: user.id,
        createdAt: now
      }).run()
    }
  }

  const finalInvoice = await db.update(invoices).set({
    paidNow: paidNowAmount,
    openAccountId
  }).where(eq(invoices.id, savedInvoice.id)).returning().get()

  await db.insert(auditLogs).values({
    userId: user.id,
    action: 'inventory_invoice',
    entity: 'invoices',
    entityId: savedInvoice.id,
    details: `ثبت فاکتور #${savedInvoice.id} از ${vendorName}: ${summaryNames} (جمع: ${invoiceTotal} ${currency})`,
    createdAt: now
  }).run()

  return { ok: true, invoice: finalInvoice, count: validatedLines.length, invoiceTotal }
})
