import { defineEventHandler, readBody, createError } from 'h3'
import { eq } from 'drizzle-orm'
import { db, libsqlClient } from '../../db'
import { inventoryMovements, inventoryItems, openAccounts, transactions, settings, auditLogs } from '../../db/schema'
import { requireUser, assertEventMutable } from '../../utils/auth'
import { parseJalaliDateTimeToMs, getJalaliParts } from '../../../shared/utils/format'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const body = await readBody<{
    eventId?: number
    itemId: number
    type: 'in' | 'out'
    quantity: number
    unitPrice?: number | null
    totalPrice?: number | null
    currency?: 'IRR' | 'USD' | 'IQD' | null
    vendorName?: string
    paymentStatus?: 'paid' | 'unpaid' | 'partial' | 'none'
    paidNow?: number
    description?: string
    jalaliDate?: string
    timeStr?: string
  }>(event)

  const appSettings = await db.select().from(settings).where(eq(settings.id, 1)).get()
  const eventId = body.eventId || appSettings?.activeEventId
  if (!eventId) {
    throw createError({ statusCode: 400, statusMessage: 'مراسم فعال مشخص نیست' })
  }
  await assertEventMutable(eventId, user)

  const item = await db.select().from(inventoryItems).where(eq(inventoryItems.id, Number(body.itemId))).get()
  if (!item) {
    throw createError({ statusCode: 404, statusMessage: 'کالا یافت نشد' })
  }

  const quantity = Number(body.quantity)
  if (!quantity || quantity <= 0 || Number.isNaN(quantity)) {
    throw createError({ statusCode: 400, statusMessage: 'مقدار/تعداد باید بزرگ‌تر از صفر باشد' })
  }

  if (body.type === 'out') {
    const stockRes = await libsqlClient.execute({
      sql: `SELECT COALESCE(SUM(CASE WHEN type = 'in' THEN quantity ELSE -quantity END), 0) as remaining
            FROM inventory_movements
            WHERE event_id = ? AND item_id = ?`,
      args: [eventId, item.id]
    })
    const remaining = Number(stockRes.rows[0]?.remaining ?? 0)
    if (quantity > remaining) {
      throw createError({
        statusCode: 400,
        statusMessage: `موجودی انبار کافی نیست (موجودی فعلی ${item.name}: ${remaining} ${item.unit})`
      })
    }
  }

  const now = Date.now()
  const defaultParts = getJalaliParts(now)
  const { occurredAt, jalaliDate } = body.jalaliDate
    ? parseJalaliDateTimeToMs(body.jalaliDate, body.timeStr || defaultParts.timeStr)
    : { occurredAt: now, jalaliDate: defaultParts.jalaliDate }

  const unitPrice = body.unitPrice ? Math.round(Number(body.unitPrice)) : null
  const totalPrice = body.totalPrice
    ? Math.round(Number(body.totalPrice))
    : (unitPrice ? Math.round(unitPrice * quantity) : null)

  const paymentStatus = body.type === 'out' ? 'none' : (body.paymentStatus ?? 'none')
  const currency = body.currency ?? 'IRR'
  const vendorName = body.vendorName?.trim() || 'فروشنده روزانه'

  let openAccountId: number | null = null

  if (body.type === 'in' && totalPrice && totalPrice > 0 && paymentStatus !== 'none') {
    if (paymentStatus === 'paid') {
      await db.insert(transactions).values({
        eventId,
        currency,
        direction: 'out',
        category: 'daily_expense',
        amount: totalPrice,
        personName: vendorName,
        description: `خرید روزانه: ${quantity} ${item.unit} ${item.name}`,
        occurredAt,
        jalaliDate,
        createdById: user.id,
        createdAt: now
      }).run()
    } else if (paymentStatus === 'unpaid' || paymentStatus === 'partial') {
      const paidNow = paymentStatus === 'partial' ? Math.max(0, Math.round(Number(body.paidNow ?? 0))) : 0
      if (paidNow > totalPrice) {
        throw createError({ statusCode: 400, statusMessage: 'مبلغ پرداخت‌شده نمی‌تواند از جمع کل فاکتور بیشتر باشد' })
      }
      const oa = await db.insert(openAccounts).values({
        eventId,
        type: 'unpaid_invoice',
        side: 'payable',
        title: `فاکتور خرید ${item.name} (${quantity} ${item.unit})`,
        counterpartyName: vendorName,
        currency,
        totalAmount: totalPrice,
        paidAmount: paidNow,
        status: paidNow >= totalPrice ? 'settled' : 'open',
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
          description: `پرداخت بخشی از فاکتور ${item.name}`,
          occurredAt,
          jalaliDate,
          createdById: user.id,
          createdAt: now
        }).run()
      }
    }
  }

  const created = await db.insert(inventoryMovements).values({
    eventId,
    itemId: item.id,
    type: body.type,
    quantity,
    unitPrice,
    totalPrice,
    currency: totalPrice ? currency : null,
    vendorName: body.type === 'in' ? vendorName : null,
    paymentStatus,
    openAccountId,
    description: body.description?.trim() || '',
    occurredAt,
    jalaliDate,
    createdById: user.id,
    createdAt: now
  }).returning().get()

  await db.insert(auditLogs).values({
    userId: user.id,
    action: body.type === 'in' ? 'inventory_in' : 'inventory_out',
    entity: 'inventory_movements',
    entityId: created.id,
    details: `${body.type === 'in' ? 'ورود/خرید' : 'مصرف/پخت'} ${quantity} ${item.unit} ${item.name}`,
    createdAt: now
  }).run()

  return created
})
