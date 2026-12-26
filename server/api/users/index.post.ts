import { defineEventHandler, readBody, createError } from 'h3'
import { eq } from 'drizzle-orm'
import { db } from '../../db'
import { users, auditLogs } from '../../db/schema'
import { requireAdmin, hashPassword } from '../../utils/auth'

export default defineEventHandler(async (event) => {
  const admin = await requireAdmin(event)
  const body = await readBody<{
    id?: number
    username?: string
    displayName?: string
    password?: string
    role?: 'admin' | 'operator'
    isActive?: boolean
  }>(event)

  const now = Date.now()

  if (body.id) {
    const existing = await db.select().from(users).where(eq(users.id, body.id)).get()
    if (!existing) throw createError({ statusCode: 404, statusMessage: 'کاربر یافت نشد' })

    const updates: Partial<typeof users.$inferInsert> = {}
    if (body.displayName?.trim()) updates.displayName = body.displayName.trim()
    if (body.role && ['admin', 'operator'].includes(body.role)) updates.role = body.role
    if (body.isActive !== undefined) {
      if (existing.id === admin.id && !body.isActive) {
        throw createError({ statusCode: 400, statusMessage: 'نمی‌توانید حساب خودتان را غیرفعال کنید' })
      }
      updates.isActive = body.isActive
    }
    if (body.password && body.password.length >= 4) {
      updates.passwordHash = hashPassword(body.password)
    }

    await db.update(users).set(updates).where(eq(users.id, body.id)).run()
    await db.insert(auditLogs).values({
      userId: admin.id,
      action: 'update_user',
      entity: 'users',
      entityId: body.id,
      details: `ویرایش کاربر ${existing.username}`,
      createdAt: now
    }).run()

    return { ok: true }
  }

  const username = body.username?.trim()
  const displayName = body.displayName?.trim()
  const password = body.password ?? ''
  if (!username || !displayName || password.length < 4) {
    throw createError({ statusCode: 400, statusMessage: 'نام کاربری، نام نمایشی و رمز عبور (حداقل ۴ کاراکتر) الزامی است' })
  }

  const dup = await db.select().from(users).where(eq(users.username, username)).get()
  if (dup) {
    throw createError({ statusCode: 409, statusMessage: 'این نام کاربری قبلاً ثبت شده است' })
  }

  const created = await db.insert(users).values({
    username,
    displayName,
    passwordHash: hashPassword(password),
    role: body.role === 'admin' ? 'admin' : 'operator',
    isActive: true,
    createdAt: now
  }).returning({
    id: users.id,
    username: users.username,
    displayName: users.displayName,
    role: users.role,
    isActive: users.isActive
  }).get()

  await db.insert(auditLogs).values({
    userId: admin.id,
    action: 'create_user',
    entity: 'users',
    entityId: created.id,
    details: `ایجاد کاربر جدید: ${username} (${created.role})`,
    createdAt: now
  }).run()

  return created
})
