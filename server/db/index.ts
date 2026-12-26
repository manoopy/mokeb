import fs from 'node:fs'
import path from 'node:path'
import { createClient } from '@libsql/client'
import { drizzle } from 'drizzle-orm/libsql'
import * as schema from './schema'
import { hashPassword } from '../utils/auth'

const tursoUrl = process.env.TURSO_DATABASE_URL
const tursoToken = process.env.TURSO_AUTH_TOKEN

let clientUrl: string
if (tursoUrl) {
  clientUrl = tursoUrl
} else {
  const dbPath = process.env.DB_PATH || './data/mokeb.db'
  const resolvedPath = path.resolve(process.cwd(), dbPath)
  fs.mkdirSync(path.dirname(resolvedPath), { recursive: true })
  clientUrl = `file:${resolvedPath}`
}

export const libsqlClient = createClient({
  url: clientUrl,
  authToken: tursoToken || undefined
})

export const db = drizzle(libsqlClient, { schema })

let readyPromise: Promise<void> | null = null

export function ensureDatabaseReady(): Promise<void> {
  if (!readyPromise) {
    readyPromise = initDb().catch((err) => {
      readyPromise = null
      throw err
    })
  }
  return readyPromise
}

async function initDb() {
  const statements = [
    `CREATE TABLE IF NOT EXISTS settings (
      id INTEGER PRIMARY KEY,
      mokeb_name TEXT NOT NULL DEFAULT 'موکب حضرت ابوالفضل (ع) - نجف اشرف',
      logo_data_url TEXT,
      active_event_id INTEGER
    )`,
    `CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'operator',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at INTEGER NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      year TEXT NOT NULL,
      description TEXT,
      is_locked INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS donors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phone TEXT,
      notes TEXT,
      created_at INTEGER NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS open_accounts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id INTEGER NOT NULL REFERENCES events(id),
      type TEXT NOT NULL,
      side TEXT NOT NULL,
      title TEXT NOT NULL,
      counterparty_name TEXT NOT NULL,
      currency TEXT NOT NULL,
      total_amount INTEGER NOT NULL,
      paid_amount INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'open',
      notes TEXT,
      occurred_at INTEGER NOT NULL,
      jalali_date TEXT NOT NULL,
      created_by_id INTEGER REFERENCES users(id),
      created_at INTEGER NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id INTEGER NOT NULL REFERENCES events(id),
      currency TEXT NOT NULL,
      direction TEXT NOT NULL,
      category TEXT NOT NULL,
      amount INTEGER NOT NULL,
      person_name TEXT NOT NULL,
      donor_id INTEGER REFERENCES donors(id),
      open_account_id INTEGER REFERENCES open_accounts(id),
      description TEXT,
      occurred_at INTEGER NOT NULL,
      jalali_date TEXT NOT NULL,
      created_by_id INTEGER REFERENCES users(id),
      created_at INTEGER NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS inventory_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      unit TEXT NOT NULL DEFAULT 'کیلوگرم',
      notes TEXT,
      created_at INTEGER NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS inventory_movements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id INTEGER NOT NULL REFERENCES events(id),
      item_id INTEGER NOT NULL REFERENCES inventory_items(id),
      type TEXT NOT NULL,
      quantity REAL NOT NULL,
      unit_price INTEGER,
      total_price INTEGER,
      currency TEXT,
      vendor_name TEXT,
      payment_status TEXT NOT NULL DEFAULT 'none',
      open_account_id INTEGER REFERENCES open_accounts(id),
      description TEXT,
      occurred_at INTEGER NOT NULL,
      jalali_date TEXT NOT NULL,
      created_by_id INTEGER REFERENCES users(id),
      created_at INTEGER NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id),
      action TEXT NOT NULL,
      entity TEXT NOT NULL,
      entity_id INTEGER,
      details TEXT,
      created_at INTEGER NOT NULL
    )`
  ]

  for (const sql of statements) {
    await libsqlClient.execute(sql)
  }

  const now = Date.now()

  const userRes = await libsqlClient.execute('SELECT COUNT(*) as c FROM users')
  const userCount = Number(userRes.rows[0]?.c ?? 0)
  if (userCount === 0) {
    await libsqlClient.execute({
      sql: 'INSERT INTO users (username, display_name, password_hash, role, is_active, created_at) VALUES (?, ?, ?, ?, 1, ?)',
      args: ['admin', 'مدیر موکب', hashPassword('admin1234'), 'admin', now]
    })
    await libsqlClient.execute({
      sql: 'INSERT INTO users (username, display_name, password_hash, role, is_active, created_at) VALUES (?, ?, ?, ?, 1, ?)',
      args: ['operator', 'حسابدار موکب', hashPassword('123456'), 'operator', now]
    })
  }

  const eventRes = await libsqlClient.execute('SELECT COUNT(*) as c FROM events')
  const eventCount = Number(eventRes.rows[0]?.c ?? 0)
  let activeEventId = 1
  if (eventCount === 0) {
    const info = await libsqlClient.execute({
      sql: 'INSERT INTO events (name, year, description, is_locked, created_at) VALUES (?, ?, ?, 0, ?)',
      args: ['اربعین ۱۴۰۴', '۱۴۰۴', 'حسابداری مراسم اربعین حسینی ۱۴۰۴ - نجف اشرف', now]
    })
    activeEventId = Number(info.lastInsertRowid ?? 1)
  } else {
    const firstEv = await libsqlClient.execute('SELECT id FROM events ORDER BY id DESC LIMIT 1')
    activeEventId = Number(firstEv.rows[0]?.id ?? 1)
  }

  const settingsRes = await libsqlClient.execute('SELECT id FROM settings WHERE id = 1')
  if (settingsRes.rows.length === 0) {
    await libsqlClient.execute({
      sql: 'INSERT INTO settings (id, mokeb_name, logo_data_url, active_event_id) VALUES (1, ?, NULL, ?)',
      args: ['موکب حضرت ابوالفضل (ع) - نجف اشرف', activeEventId]
    })
  }

  const invRes = await libsqlClient.execute('SELECT COUNT(*) as c FROM inventory_items')
  const invCount = Number(invRes.rows[0]?.c ?? 0)
  if (invCount === 0) {
    const defaults = [
      ['برنج', 'کیلوگرم', 'برنج مصرفی اطعام'],
      ['گوجه فرنگی', 'کیلوگرم', ''],
      ['شکر', 'کیلوگرم', ''],
      ['روغن', 'لیتر', ''],
      ['پیاز', 'کیلوگرم', ''],
      ['سیب زمینی', 'کیلوگرم', '']
    ]
    for (const [name, unit, notes] of defaults) {
      await libsqlClient.execute({
        sql: 'INSERT INTO inventory_items (name, unit, notes, created_at) VALUES (?, ?, ?, ?)',
        args: [name!, unit!, notes!, now]
      })
    }
  }
}
