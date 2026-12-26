import { defineEventHandler, getRouterParam, readBody, createError } from 'h3'
import { eq } from 'drizzle-orm'
import { db } from '../../../db'
import { openAccounts, transactions, settings, auditLogs } from '../../../db/schema'
import { requireUser, assertEventMutable } from '../../../utils/auth'
import { parseJalaliDateTimeToMs, getJalaliParts } from '../../../../shared/utils/format'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const id = Number(getRouterParam(event, 'id'))
  if (!id || Number.isNaN(id)) {
    throw createError({ statusCode: 400, statusMessage: 'شناسه حساب نامعتبر است' })
  }

  const account = await db.select().from(openAccounts).where(eq(openAccounts.id, id)).get()
  if (!account) {
    throw createError({ statusCode: 404, statusMessage: 'حساب یافت نشد' })
  }

  const body = await readBody<{
    amount: number
    eventId?: number
    description?: string
    jalaliDate?: string
    timeStr?: string
  }>(event)

  const amount = Math.round(Number(body.amount))
  const remaining = account.totalAmount - account.paidAmount
  if (!amount || amount <= 0 || Number.isNaN(amount)) {
    throw createError({ statusCode: 400, statusMessage: 'مبلغ قسط/پرداخت باید بزرگ‌تر از صفر باشد' })
  }
  if (amount > remaining) {
    throw createError({ statusCode: 400, statusMessage: `مبلغ نمی‌تواند بیشتر از مانده حساب (${remaining}) باشد` })
  }

  const appSettings = await db.select().from(settings).where(eq(settings.id, 1)).get()
  const cashEventId = body.eventId || appSettings?.activeEventId || account.eventId
  await assertEventMutable(cashEventId, user)

  const now = Date.now()
  const defaultParts = getJalaliParts(now)
  const { occurredAt, jalaliDate } = body.jalaliDate
    ? parseJalaliDateTimeToMs(body.jalaliDate, body.timeStr || defaultParts.timeStr)
    : { occurredAt: now, jalaliDate: defaultParts.jalaliDate }

  const direction = account.side === 'payable' ? 'out' : 'in'
  const category = account.type === 'loan_given' || account.type === 'loan_received'
    ? 'loan_repayment'
    : account.side === 'payable'
      ? 'debt_payment'
      : 'receivable_collection'

  const tx = await db.insert(transactions).values({
    eventId: cashEventId,
    currency: account.currency,
    direction,
    category,
    amount,
    personName: account.counterpartyName,
    openAccountId: account.id,
    description: body.description?.trim() || `پرداخت قسط/تسویه بابت: ${account.title}`,
    occurredAt,
    jalaliDate,
    createdById: user.id,
    createdAt: now
  }).returning().get()

  const newPaid = account.paidAmount + amount
  const newStatus = newPaid >= account.totalAmount ? 'settled' : 'open'

  const updated = await db.update(openAccounts).set({
    paidAmount: newPaid,
    status: newStatus
  }).where(eq(openAccounts.id, account.id)).returning().get()

  await db.insert(auditLogs).values({
    userId: user.id,
    action: 'pay_open_account',
    entity: 'open_accounts',
    entityId: account.id,
    details: `ثبت قسط/پرداخت ${amount} ${account.currency} بابت ${account.title}`,
    createdAt: now
  }).run()

  return {
    account: updated,
    transaction: tx
  }
})
