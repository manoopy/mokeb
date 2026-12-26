import { defineEventHandler, readBody, createError } from 'h3'
import { eq } from 'drizzle-orm'
import { db } from '../../db'
import { transactions, settings, auditLogs } from '../../db/schema'
import { requireUser, assertEventMutable } from '../../utils/auth'
import { CURRENCY_META, parseJalaliDateTimeToMs, getJalaliParts, type CurrencyCode } from '../../../shared/utils/format'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const body = await readBody<{
    eventId?: number
    fromCurrency: CurrencyCode
    toCurrency: CurrencyCode
    fromAmount: number
    toAmount: number
    exchangeOffice?: string
    jalaliDate?: string
    timeStr?: string
    description?: string
  }>(event)

  const appSettings = await db.select().from(settings).where(eq(settings.id, 1)).get()
  const eventId = body.eventId || appSettings?.activeEventId
  if (!eventId) {
    throw createError({ statusCode: 400, statusMessage: 'مراسم فعال مشخص نیست' })
  }
  await assertEventMutable(eventId, user)

  if (body.fromCurrency === body.toCurrency) {
    throw createError({ statusCode: 400, statusMessage: 'ارز مبدا و مقصد نمی‌توانند یکسان باشند' })
  }

  const fromAmount = Math.round(Number(body.fromAmount))
  const toAmount = Math.round(Number(body.toAmount))
  if (!fromAmount || fromAmount <= 0 || !toAmount || toAmount <= 0) {
    throw createError({ statusCode: 400, statusMessage: 'مبالغ تبدیل باید بزرگ‌تر از صفر باشند' })
  }

  const now = Date.now()
  const defaultParts = getJalaliParts(now)
  const { occurredAt, jalaliDate } = body.jalaliDate
    ? parseJalaliDateTimeToMs(body.jalaliDate, body.timeStr || defaultParts.timeStr)
    : { occurredAt: now, jalaliDate: defaultParts.jalaliDate }

  const office = body.exchangeOffice?.trim() || 'صرافی'
  const note = body.description?.trim() ? ` (${body.description.trim()})` : ''

  const outTx = await db.insert(transactions).values({
    eventId,
    currency: body.fromCurrency,
    direction: 'out',
    category: 'other',
    amount: fromAmount,
    personName: office,
    description: `تبدیل ارز به ${toAmount.toLocaleString('fa-IR')} ${CURRENCY_META[body.toCurrency].unit}${note}`,
    occurredAt,
    jalaliDate,
    createdById: user.id,
    createdAt: now
  }).returning().get()

  const inTx = await db.insert(transactions).values({
    eventId,
    currency: body.toCurrency,
    direction: 'in',
    category: 'other',
    amount: toAmount,
    personName: office,
    description: `تبدیل ارز از ${fromAmount.toLocaleString('fa-IR')} ${CURRENCY_META[body.fromCurrency].unit}${note}`,
    occurredAt,
    jalaliDate,
    createdById: user.id,
    createdAt: now
  }).returning().get()

  await db.insert(auditLogs).values({
    userId: user.id,
    action: 'currency_exchange',
    entity: 'transactions',
    entityId: outTx.id,
    details: `تبدیل ${fromAmount} ${body.fromCurrency} به ${toAmount} ${body.toCurrency} (${office})`,
    createdAt: now
  }).run()

  return { ok: true, outTx, inTx }
})
