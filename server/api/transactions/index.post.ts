import { defineEventHandler, readBody, createError } from 'h3'
import { eq } from 'drizzle-orm'
import { db } from '../../db'
import { transactions, donors, settings, auditLogs } from '../../db/schema'
import { requireUser, assertEventMutable } from '../../utils/auth'
import { parseJalaliDateTimeToMs, getJalaliParts } from '../../../shared/utils/format'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const body = await readBody<{
    eventId?: number
    currency: 'IRR' | 'USD' | 'IQD'
    direction: 'in' | 'out'
    category: typeof transactions.$inferInsert.category
    amount: number
    personName: string
    donorId?: number | null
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

  const amount = Math.round(Number(body.amount))
  if (!amount || amount <= 0 || Number.isNaN(amount)) {
    throw createError({ statusCode: 400, statusMessage: 'مبلغ باید بزرگ‌تر از صفر باشد' })
  }

  const personName = body.personName?.trim()
  if (!personName) {
    throw createError({ statusCode: 400, statusMessage: 'نام شخص / طرف حساب الزامی است' })
  }

  if (!['IRR', 'USD', 'IQD'].includes(body.currency)) {
    throw createError({ statusCode: 400, statusMessage: 'نوع ارز نامعتبر است' })
  }

  let donorId = body.donorId ?? null
  if (body.category === 'donation' && !donorId) {
    // Auto-match existing donor by exact name or create a new donor record
    const existingDonor = await db.select().from(donors).where(eq(donors.name, personName)).get()
    if (existingDonor) {
      donorId = existingDonor.id
    } else {
      const newDonor = await db.insert(donors).values({
        name: personName,
        createdAt: Date.now()
      }).returning().get()
      donorId = newDonor.id
    }
  }

  const now = Date.now()
  const defaultParts = getJalaliParts(now)
  const { occurredAt, jalaliDate } = body.jalaliDate
    ? parseJalaliDateTimeToMs(body.jalaliDate, body.timeStr || defaultParts.timeStr)
    : { occurredAt: now, jalaliDate: defaultParts.jalaliDate }

  const created = await db.insert(transactions).values({
    eventId,
    currency: body.currency,
    direction: body.direction,
    category: body.category || (body.direction === 'in' ? 'donation' : 'daily_expense'),
    amount,
    personName,
    donorId,
    description: body.description?.trim() || '',
    occurredAt,
    jalaliDate,
    createdById: user.id,
    createdAt: now
  }).returning().get()

  await db.insert(auditLogs).values({
    userId: user.id,
    action: 'create_transaction',
    entity: 'transactions',
    entityId: created.id,
    details: `${body.direction === 'in' ? 'دریافت' : 'پرداخت'} ${amount} ${body.currency} - ${personName}`,
    createdAt: now
  }).run()

  return created
})
