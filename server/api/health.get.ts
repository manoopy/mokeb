import { defineEventHandler } from 'h3'
import { ensureDatabaseReady, libsqlClient } from '../db'

export default defineEventHandler(async () => {
  const hasTursoUrl = Boolean(process.env.TURSO_DATABASE_URL?.trim())
  const hasTursoToken = Boolean(process.env.TURSO_AUTH_TOKEN?.trim())
  const hasSessionSecret = Boolean(process.env.SESSION_SECRET?.trim())

  try {
    await ensureDatabaseReady()
    const res = await libsqlClient.execute('SELECT COUNT(*) as c FROM users')
    return {
      ok: true,
      hasTursoUrl,
      hasTursoToken,
      hasSessionSecret,
      userCount: Number(res.rows[0]?.c ?? 0)
    }
  } catch (err: unknown) {
    const e = err as { message?: string; code?: string }
    return {
      ok: false,
      hasTursoUrl,
      hasTursoToken,
      hasSessionSecret,
      error: e?.message || String(err),
      code: e?.code || null
    }
  }
})
