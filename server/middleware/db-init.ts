import { defineEventHandler } from 'h3'
import { ensureDatabaseReady } from '../db'

export default defineEventHandler(async (event) => {
  if (event.path.startsWith('/api/')) {
    await ensureDatabaseReady()
  }
})
