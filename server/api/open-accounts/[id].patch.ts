import { defineEventHandler, getRouterParam, readBody, createError } from 'h3'
import { eq } from 'drizzle-orm'
import { db } from '../../db'
import { openAccounts, auditLogs } from '../../db/schema'
import { requireUser, assertEventMutable } from '../../utils/auth'
import { toAsciiDigits } from '../../../shared/utils/format'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const id = Number(getRouterParam(event, 'id'))
  if (!id || Number.isNaN(id)) {
    throw createError({ statusCode: 400, statusMessage: 'شناسه پرونده نامعتبر است' })
  }

  const existing = await db.select().from(openAccounts).where(eq(openAccounts.id, id)).get()
  if (!existing) {
    throw createError({ statusCode: 404, statusMessage: 'پرونده یافت نشد' })
  }

  await assertEventMutable(existing.eventId, user)

  const body = await readBody<{
    title?: string
    counterpartyName?: string
    totalAmount?: number
    dueJalaliDate?: string | null
    notes?: string
  }>(event)

  const title = body.title !== undefined ? body.title.trim() : existing.title
  const counterpartyName = body.counterpartyName !== undefined ? body.counterpartyName.trim() : existing.counterpartyName
  if (!title || !counterpartyName) {
    throw createError({ statusCode: 400, statusMessage: 'عنوان و نام طرف حساب الزامی است' })
  }

  const totalAmount = body.totalAmount !== undefined ? Math.round(Number(body.totalAmount)) : existing.totalAmount
  if (totalAmount < existing.paidAmount) {
    throw createError({ statusCode: 400, statusMessage: `مبلغ کل نمی‌تواند کمتر از مبلغ پرداخت‌شده (${existing.paidAmount}) باشد` })
  }

  const dueJalaliDate = body.dueJalaliDate !== undefined
    ? (body.dueJalaliDate ? toAsciiDigits(body.dueJalaliDate).trim().replace(/-/g, '/') : null)
    : existing.dueJalaliDate

  const updated = await db.update(openAccounts).set({
    title,
    counterpartyName,
    totalAmount,
    status: existing.paidAmount >= totalAmount ? 'settled' : 'open',
    dueJalaliDate,
    notes: body.notes !== undefined ? body.notes.trim() : existing.notes
  }).where(eq(openAccounts.id, id)).returning().get()

  await db.insert(auditLogs).values({
    userId: user.id,
    action: 'update_open_account',
    entity: 'open_accounts',
    entityId: id,
    details: `ویرایش پرونده: ${title} (${counterpartyName})`,
    createdAt: Date.now()
  }).run()

  return updated
})
