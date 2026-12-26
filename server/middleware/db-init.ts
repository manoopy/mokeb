import { defineEventHandler } from 'h3'
import { ensureDatabaseReady } from '../db'

export default defineEventHandler(async (event) => {
  if (
    event.path.startsWith('/api/') &&
    !event.path.startsWith('/api/_nuxt_icon') &&
    !event.path.startsWith('/api/health')
  ) {
    await ensureDatabaseReady()
  }
})
