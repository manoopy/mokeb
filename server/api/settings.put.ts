import { defineEventHandler, readBody, createError } from 'h3'
import { eq } from 'drizzle-orm'
import { db } from '../db'
import { settings, auditLogs } from '../db/schema'
import { requireAdmin, requireUser } from '../utils/auth'

export default defineEventHandler(async (event) => {
  const body = await readBody<{
    mokebName?: string
    logoDataUrl?: string | null
    activeEventId?: number
  }>(event)

  // Any logged-in user can switch activeEventId for viewing; only admin can change mokebName/logo
  if (body.mokebName !== undefined || body.logoDataUrl !== undefined) {
    const admin = await requireAdmin(event)
    const updates: Partial<typeof settings.$inferInsert> = {}
    if (body.mokebName !== undefined) {
      const name = body.mokebName.trim()
      if (!name) throw createError({ statusCode: 400, statusMessage: 'نام موکب نمی‌تواند خالی باشد' })
      updates.mokebName = name
    }
    if (body.logoDataUrl !== undefined) {
      if (body.logoDataUrl && body.logoDataUrl.length > 280_000) {
        throw createError({ statusCode: 400, statusMessage: 'حجم تصویر لوگو نباید بیشتر از ۲۰۰ کیلوبایت باشد' })
      }
      updates.logoDataUrl = body.logoDataUrl
    }
    if (body.activeEventId !== undefined) {
      updates.activeEventId = body.activeEventId
    }
    await db.update(settings).set(updates).where(eq(settings.id, 1)).run()
    await db.insert(auditLogs).values({
      userId: admin.id,
      action: 'update_settings',
      entity: 'settings',
      entityId: 1,
      details: `بروزرسانی تنظیمات موکب`,
      createdAt: Date.now()
    }).run()
  } else if (body.activeEventId !== undefined) {
    await requireUser(event)
    await db.update(settings).set({ activeEventId: body.activeEventId }).where(eq(settings.id, 1)).run()
  }

  return await db.select().from(settings).where(eq(settings.id, 1)).get()
})
