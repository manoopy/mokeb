import { defineEventHandler, readBody, createError } from 'h3'
import { eq } from 'drizzle-orm'
import { db } from '../../db'
import { openAccounts, transactions, settings, auditLogs } from '../../db/schema'
import { requireUser, assertEventMutable } from '../../utils/auth'
import { parseJalaliDateTimeToMs, getJalaliParts, toAsciiDigits } from '../../../shared/utils/format'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const body = await readBody<{
    eventId?: number
    type: typeof openAccounts.$inferInsert.type
    title: string
    counterpartyName: string
    counterpartyPhone?: string | null
    currency: 'IRR' | 'USD' | 'IQD'
    totalAmount: number
    initialPaidAmount?: number
    dueJalaliDate?: string | null
    notes?: string
    jalaliDate?: string
    timeStr?: string
  }>(event)

  const appSettings = await db.select().from(settings).where(eq(settings.id, 1)).get()
  const eventId = body.eventId || appSettings?.activeEventId
  if (!eventId) {
    throw createError({ statusCode: 400, statusMessage: 'مراسم فعال مشخص نیست' })
  }

  await assertEventMutable(eventId, user)

  const totalAmount = Math.round(Number(body.totalAmount))
  const initialPaidAmount = Math.max(0, Math.round(Number(body.initialPaidAmount ?? 0)))

  if (!totalAmount || totalAmount <= 0 || Number.isNaN(totalAmount)) {
    throw createError({ statusCode: 400, statusMessage: 'مبلغ کل باید بزرگ‌تر از صفر باشد' })
  }
  if (initialPaidAmount > totalAmount) {
    throw createError({ statusCode: 400, statusMessage: 'مبلغ پرداخت اولیه نمی‌تواند از مبلغ کل بیشتر باشد' })
  }

  const title = body.title?.trim()
  const counterpartyName = body.counterpartyName?.trim()
  if (!title || !counterpartyName) {
    throw createError({ statusCode: 400, statusMessage: 'عنوان و نام طرف حساب الزامی است' })
  }

  const side: 'receivable' | 'payable' =
    body.type === 'equipment_receivable' || body.type === 'loan_given' ? 'receivable' : 'payable'

  const now = Date.now()
  const defaultParts = getJalaliParts(now)
  const { occurredAt, jalaliDate } = body.jalaliDate
    ? parseJalaliDateTimeToMs(body.jalaliDate, body.timeStr || defaultParts.timeStr)
    : { occurredAt: now, jalaliDate: defaultParts.jalaliDate }

  const status = initialPaidAmount >= totalAmount ? 'settled' : 'open'

  const dueJalaliDate = body.dueJalaliDate?.trim()
    ? toAsciiDigits(body.dueJalaliDate).trim().replace(/-/g, '/')
    : null

  const created = await db.insert(openAccounts).values({
    eventId,
    type: body.type,
    side,
    title,
    counterpartyName,
    counterpartyPhone: body.counterpartyPhone?.trim() || '',
    currency: body.currency,
    totalAmount,
    paidAmount: initialPaidAmount,
    status,
    dueJalaliDate,
    notes: body.notes?.trim() || '',
    occurredAt,
    jalaliDate,
    createdById: user.id,
    createdAt: now
  }).returning().get()

  // For loans, record the cash movement of the loan itself
  if (body.type === 'loan_given') {
    await db.insert(transactions).values({
      eventId,
      currency: body.currency,
      direction: 'out',
      category: 'loan_given',
      amount: totalAmount,
      personName: counterpartyName,
      openAccountId: created.id,
      description: `قرض دادن: ${title}`,
      occurredAt,
      jalaliDate,
      createdById: user.id,
      createdAt: now
    }).run()
  } else if (body.type === 'loan_received') {
    await db.insert(transactions).values({
      eventId,
      currency: body.currency,
      direction: 'in',
      category: 'loan_received',
      amount: totalAmount,
      personName: counterpartyName,
      openAccountId: created.id,
      description: `قرض گرفتن / علی‌الحساب: ${title}`,
      occurredAt,
      jalaliDate,
      createdById: user.id,
      createdAt: now
    }).run()
  } else if (initialPaidAmount > 0) {
    // Initial down payment / partial payment for equipment or invoice
    const direction = side === 'payable' ? 'out' : 'in'
    const category = body.type === 'equipment_payable'
      ? 'equipment_purchase'
      : body.type === 'equipment_receivable'
        ? 'equipment_sale'
        : 'debt_payment'

    await db.insert(transactions).values({
      eventId,
      currency: body.currency,
      direction,
      category,
      amount: initialPaidAmount,
      personName: counterpartyName,
      openAccountId: created.id,
      description: `پرداخت/دریافت اولیه بابت: ${title}`,
      occurredAt,
      jalaliDate,
      createdById: user.id,
      createdAt: now
    }).run()
  }

  await db.insert(auditLogs).values({
    userId: user.id,
    action: 'create_open_account',
    entity: 'open_accounts',
    entityId: created.id,
    details: `${title} (${counterpartyName}) - ${totalAmount} ${body.currency}`,
    createdAt: now
  }).run()

  return created
})
