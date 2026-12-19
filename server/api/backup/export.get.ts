import fs from 'node:fs'
import { defineEventHandler, setHeader } from 'h3'
import { getDbPath, sqlite } from '../../db'
import { requireAdmin } from '../../utils/auth'

export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  // Checkpoint WAL so the .db file contains all latest writes
  sqlite.pragma('wal_checkpoint(TRUNCATE)')
  const filePath = getDbPath()
  const buf = fs.readFileSync(filePath)
  const dateTag = new Date().toISOString().slice(0, 10)
  setHeader(event, 'Content-Type', 'application/octet-stream')
  setHeader(event, 'Content-Disposition', `attachment; filename="mokeb-backup-${dateTag}.db"`)
  return buf
})
