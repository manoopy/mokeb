import crypto from 'node:crypto'
import { getCookie, setCookie, deleteCookie, createError, type H3Event } from 'h3'
import { eq } from 'drizzle-orm'
import { db } from '../db'
import { users, events } from '../db/schema'

const COOKIE_NAME = 'mokeb_session'

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex')
  const derived = crypto.scryptSync(password, salt, 64).toString('hex')
  return `${salt}:${derived}`
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, key] = storedHash.split(':')
  if (!salt || !key) return false
  const derived = crypto.scryptSync(password, salt, 64)
  const keyBuf = Buffer.from(key, 'hex')
  if (derived.length !== keyBuf.length) return false
  return crypto.timingSafeEqual(derived, keyBuf)
}

function signToken(payload: string, secret: string): string {
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url')
  return `${payload}.${sig}`
}

function verifyToken(token: string, secret: string): string | null {
  const dotIdx = token.lastIndexOf('.')
  if (dotIdx === -1) return null
  const payload = token.slice(0, dotIdx)
  const sig = token.slice(dotIdx + 1)
  const expected = crypto.createHmac('sha256', secret).update(payload).digest('base64url')
  const sigBuf = Buffer.from(sig)
  const expBuf = Buffer.from(expected)
  if (sigBuf.length !== expBuf.length) return null
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null
  return payload
}

function getSessionSecret(event: H3Event): string {
  const config = useRuntimeConfig(event)
  return process.env.SESSION_SECRET || config.sessionSecret || 'mokeb-najaf-secret-key-fallback'
}

export function createSessionCookie(event: H3Event, userId: number) {
  const payload = Buffer.from(JSON.stringify({ uid: userId, iat: Date.now() })).toString('base64url')
  const token = signToken(payload, getSessionSecret(event))
  setCookie(event, COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 30
  })
}

export function clearSessionCookie(event: H3Event) {
  deleteCookie(event, COOKIE_NAME, { path: '/' })
}

export interface SessionUser {
  id: number
  username: string
  displayName: string
  role: 'admin' | 'operator'
}

export async function getSessionUser(event: H3Event): Promise<SessionUser | null> {
  const token = getCookie(event, COOKIE_NAME)
  if (!token) return null
  const payload = verifyToken(token, getSessionSecret(event))
  if (!payload) return null
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { uid: number }
    const user = await db.select({
      id: users.id,
      username: users.username,
      displayName: users.displayName,
      role: users.role,
      isActive: users.isActive
    }).from(users).where(eq(users.id, data.uid)).get()
    if (!user || !user.isActive) return null
    return {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      role: user.role
    }
  } catch {
    return null
  }
}

export async function requireUser(event: H3Event): Promise<SessionUser> {
  const user = await getSessionUser(event)
  if (!user) {
    throw createError({ statusCode: 401, statusMessage: 'ابتدا وارد سیستم شوید' })
  }
  return user
}

export async function requireAdmin(event: H3Event): Promise<SessionUser> {
  const user = await requireUser(event)
  if (user.role !== 'admin') {
    throw createError({ statusCode: 403, statusMessage: 'فقط مدیر به این بخش دسترسی دارد' })
  }
  return user
}

export async function assertEventMutable(eventId: number, user: SessionUser) {
  const ev = await db.select().from(events).where(eq(events.id, eventId)).get()
  if (!ev) {
    throw createError({ statusCode: 404, statusMessage: 'مراسم یافت نشد' })
  }
  if (ev.isLocked) {
    throw createError({
      statusCode: 403,
      statusMessage: user.role === 'admin'
        ? 'این مراسم قفل شده است. برای تغییر، ابتدا قفل مراسم را از بخش تنظیمات باز کنید.'
        : 'این مراسم بسته و قفل شده است و امکان تغییر توسط کاربر محدود وجود ندارد.'
    })
  }
  return ev
}
