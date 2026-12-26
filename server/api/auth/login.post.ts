import { defineEventHandler, readBody, createError } from 'h3'
import { eq } from 'drizzle-orm'
import { db } from '../../db'
import { users } from '../../db/schema'
import { verifyPassword, createSessionCookie } from '../../utils/auth'

export default defineEventHandler(async (event) => {
  const body = await readBody<{ username?: string; password?: string }>(event)
  const username = body?.username?.trim()
  const password = body?.password ?? ''

  if (!username || !password) {
    throw createError({ statusCode: 400, statusMessage: 'نام کاربری و رمز عبور الزامی است' })
  }

  const user = await db.select().from(users).where(eq(users.username, username)).get()
  if (!user || !user.isActive || !verifyPassword(password, user.passwordHash)) {
    throw createError({ statusCode: 401, statusMessage: 'نام کاربری یا رمز عبور اشتباه است' })
  }

  createSessionCookie(event, user.id)
  return {
    user: {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      role: user.role
    }
  }
})
