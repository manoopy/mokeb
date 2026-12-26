import { defineEventHandler, readBody, createError } from 'h3'
import { eq } from 'drizzle-orm'
import { db } from '../../db'
import { inventoryMovements, inventoryItems, openAccounts, transactions, settings, auditLogs } from '../../db/schema'
import { requireUser, assertEventMutable } from '../../utils/auth'
import { parseJalaliDateTimeToMs, getJalaliParts } from '../../../shared/utils/format'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const body = await readBody<{
    eventId?: number
    vendorName?: string
    currency: 'IRR' | 'USD' | 'IQD'
    paymentStatus: 'paid' | 'unpaid' | 'partial'
    paidNow?: number
    totalPrice?: number
    description?: string
    jalaliDate?: string
    timeStr?: string
    items: Array<{ itemId: number; quantity: number; lineTotal?: number }>
  }>(event)

  const appSettings = await db.select().from(settings).where(eq(settings.id, 1)).get()
  const eventId = body.eventId || appSettings?.activeEventId
  if (!eventId) {
    throw createError({ statusCode: 400, statusMessage: 'مراسم فعال مشخص نیست' })
  }
  await assertEventMutable(eventId, user)

  if (!Array.isArray(body.items) || body.items.length === 0) {
    throw createError({ statusCode: 400, statusMessage: 'حداقل یک کالا باید در فاکتور انتخاب شود' })
  }

  const allItems = await db.select().from(inventoryItems).all()
  const itemMap = new Map(allItems.map((i) => [i.id, i]))

  const validatedLines: Array<{ itemId: number; name: string; unit: string; quantity: number; lineTotal: number }> = []
  let linesSum = 0
  for (const line of body.items) {
    const item = itemMap.get(Number(line.itemId))
    if (!item) {
      throw createError({ statusCode: 404, statusMessage: 'کالای انتخاب‌شده یافت نشد' })
    }
    const qty = Number(line.quantity)
    if (!qty || qty <= 0 || Number.isNaN(qty)) {
      throw createError({ statusCode: 400, statusMessage: `مقدار ${item.name} باید بزرگ‌تر از صفر باشد` })
    }
    const lineTotal = Math.max(0, Math.round(Number(line.lineTotal ?? 0)))
    linesSum += lineTotal
    validatedLines.push({ itemId: item.id, name: item.name, unit: item.unit, quantity: qty, lineTotal })
  }

  const invoiceTotal = body.totalPrice && body.totalPrice > 0 ? Math.round(Number(body.totalPrice)) : linesSum
  const vendorName = body.vendorName?.trim() || 'فروشنده روزانه'
  const currency = body.currency || 'IRR'
  const summaryNames = validatedLines.map((l) => `${l.quantity} ${l.unit} ${l.name}`).join('، ')

  const now = Date.now()
  const defaultParts = getJalaliParts(now)
  const { occurredAt, jalaliDate } = body.jalaliDate
    ? parseJalaliDateTimeToMs(body.jalaliDate, body.timeStr || defaultParts.timeStr)
    : { occurredAt: now, jalaliDate: defaultParts.jalaliDate }

  let openAccountId: number | null = null

  if (invoiceTotal > 0) {
    if (body.paymentStatus === 'paid') {
      await db.insert(transactions).values({
        eventId,
        currency,
        direction: 'out',
        category: 'daily_expense',
        amount: invoiceTotal,
        personName: vendorName,
        description: `فاکتور خرید: ${summaryNames}`,
        occurredAt,
        jalaliDate,
        createdById: user.id,
        createdAt: now
      }).run()
    } else if (body.paymentStatus === 'unpaid' || body.paymentStatus === 'partial') {
      const paidNow = body.paymentStatus === 'partial' ? Math.max(0, Math.round(Number(body.paidNow ?? 0))) : 0
      if (paidNow > invoiceTotal) {
        throw createError({ statusCode: 400, statusMessage: 'مبلغ پرداخت‌شده نمی‌تواند از جمع کل فاکتور بیشتر باشد' })
      }
      const oa = await db.insert(openAccounts).values({
        eventId,
        type: 'unpaid_invoice',
        side: 'payable',
        title: `فاکتور خرید: ${summaryNames}`,
        counterpartyName: vendorName,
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
          description: `پرداخت بخشی از فاکتور: ${summaryNames}`,
          occurredAt,
          jalaliDate,
          createdById: user.id,
          createdAt: now
        }).run()
      }
    }
  }

  for (const line of validatedLines) {
    await db.insert(inventoryMovements).values({
      eventId,
      itemId: line.itemId,
      type: 'in',
      quantity: line.quantity,
      totalPrice: line.lineTotal > 0 ? line.lineTotal : null,
      currency: line.lineTotal > 0 ? currency : null,
      vendorName,
      paymentStatus: invoiceTotal > 0 ? body.paymentStatus : 'none',
      openAccountId,
      description: body.description?.trim() || `فاکتور چندقلمی (${vendorName})`,
      occurredAt,
      jalaliDate,
      createdById: user.id,
      createdAt: now
    }).run()
  }

  await db.insert(auditLogs).values({
    userId: user.id,
    action: 'inventory_invoice',
    entity: 'inventory_movements',
    entityId: openAccountId,
    details: `ثبت فاکتور چندقلمی از ${vendorName}: ${summaryNames}`,
    createdAt: now
  }).run()

  return { ok: true, count: validatedLines.length, invoiceTotal }
})
