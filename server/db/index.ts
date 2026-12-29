import fs from 'node:fs'
import path from 'node:path'
import { createClient as createWebClient, type Client } from '@libsql/client/web'
import { drizzle as drizzleWeb } from 'drizzle-orm/libsql/web'
import * as schema from './schema'
import { hashPassword } from '../utils/auth'

type DrizzleDb = ReturnType<typeof drizzleWeb<typeof schema>>

let _client: Client | null = null
let _db: DrizzleDb | null = null
let readyPromise: Promise<void> | null = null

export const libsqlClient = new Proxy({} as Client, {
  get(_target, prop) {
    if (!_client) {
      throw new Error('Database client not initialized yet. Ensure ensureDatabaseReady() was awaited.')
    }
    const val = Reflect.get(_client, prop)
    return typeof val === 'function' ? val.bind(_client) : val
  }
})

export const db = new Proxy({} as DrizzleDb, {
  get(_target, prop) {
    if (!_db) {
      throw new Error('Database not initialized yet. Ensure ensureDatabaseReady() was awaited.')
    }
    const val = Reflect.get(_db, prop)
    return typeof val === 'function' ? val.bind(_db) : val
  }
})

async function createDbConnection() {
  if (_client && _db) return

  const tursoUrl = process.env.TURSO_DATABASE_URL?.trim()
  const tursoToken = process.env.TURSO_AUTH_TOKEN?.trim()

  if (tursoUrl) {
    _client = createWebClient({
      url: tursoUrl,
      authToken: tursoToken || undefined
    })
    _db = drizzleWeb(_client, { schema })
  } else {
    if (process.env.NETLIFY || process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME) {
      throw new Error('TURSO_DATABASE_URL is not set in serverless environment variables')
    }
    const { createClient } = await import('@libsql/client')
    const { drizzle } = await import('drizzle-orm/libsql')
    const dbPath = process.env.DB_PATH || './data/mokeb.db'
    const resolvedPath = path.resolve(process.cwd(), dbPath)
    fs.mkdirSync(path.dirname(resolvedPath), { recursive: true })
    _client = createClient({ url: `file:${resolvedPath}` })
    _db = drizzle(_client, { schema }) as unknown as DrizzleDb
  }
}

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
  await createDbConnection()
  const client = _client!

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
      counterparty_phone TEXT,
      currency TEXT NOT NULL,
      total_amount INTEGER NOT NULL,
      paid_amount INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'open',
      due_jalali_date TEXT,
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
      invoice_id INTEGER,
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
      invoice_id INTEGER,
      description TEXT,
      occurred_at INTEGER NOT NULL,
      jalali_date TEXT NOT NULL,
      created_by_id INTEGER REFERENCES users(id),
      created_at INTEGER NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS invoices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id INTEGER NOT NULL REFERENCES events(id),
      vendor_name TEXT NOT NULL,
      vendor_phone TEXT,
      currency TEXT NOT NULL,
      payment_status TEXT NOT NULL,
      paid_now INTEGER NOT NULL DEFAULT 0,
      total_amount INTEGER NOT NULL,
      open_account_id INTEGER REFERENCES open_accounts(id),
      items_json TEXT NOT NULL,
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
    await client.execute(sql)
  }

  // Safe migration for existing databases
  try {
    await client.execute('ALTER TABLE open_accounts ADD COLUMN due_jalali_date TEXT')
  } catch {
    // Column already exists
  }
  try {
    await client.execute('ALTER TABLE open_accounts ADD COLUMN counterparty_phone TEXT')
  } catch {
    // Column already exists
  }
  try {
    await client.execute('ALTER TABLE transactions ADD COLUMN invoice_id INTEGER')
  } catch {
    // Column already exists
  }
  try {
    await client.execute('ALTER TABLE inventory_movements ADD COLUMN invoice_id INTEGER')
  } catch {
    // Column already exists
  }

  const now = Date.now()

  const userRes = await client.execute('SELECT COUNT(*) as c FROM users')
  const userCount = Number(userRes.rows[0]?.c ?? 0)
  if (userCount === 0) {
    await client.execute({
      sql: 'INSERT INTO users (username, display_name, password_hash, role, is_active, created_at) VALUES (?, ?, ?, ?, 1, ?)',
      args: ['admin', 'مدیر موکب', hashPassword('admin1234'), 'admin', now]
    })
    await client.execute({
      sql: 'INSERT INTO users (username, display_name, password_hash, role, is_active, created_at) VALUES (?, ?, ?, ?, 1, ?)',
      args: ['operator', 'حسابدار موکب', hashPassword('123456'), 'operator', now]
    })
  }

  const eventRes = await client.execute('SELECT COUNT(*) as c FROM events')
  const eventCount = Number(eventRes.rows[0]?.c ?? 0)
  let activeEventId = 1
  if (eventCount === 0) {
    const info = await client.execute({
      sql: 'INSERT INTO events (name, year, description, is_locked, created_at) VALUES (?, ?, ?, 0, ?)',
      args: ['اربعین ۱۴۰۴', '۱۴۰۴', 'حسابداری مراسم اربعین حسینی ۱۴۰۴ - نجف اشرف', now]
    })
    activeEventId = Number(info.lastInsertRowid ?? 1)
  } else {
    const firstEv = await client.execute('SELECT id FROM events ORDER BY id DESC LIMIT 1')
    activeEventId = Number(firstEv.rows[0]?.id ?? 1)
  }

  const settingsRes = await client.execute('SELECT id FROM settings WHERE id = 1')
  if (settingsRes.rows.length === 0) {
    await client.execute({
      sql: 'INSERT INTO settings (id, mokeb_name, logo_data_url, active_event_id) VALUES (1, ?, NULL, ?)',
      args: ['موکب حضرت ابوالفضل (ع) - نجف اشرف', activeEventId]
    })
  }

  const invRes = await client.execute('SELECT COUNT(*) as c FROM inventory_items')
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
      await client.execute({
        sql: 'INSERT INTO inventory_items (name, unit, notes, created_at) VALUES (?, ?, ?, ?)',
        args: [name!, unit!, notes!, now]
      })
    }
  }
}
