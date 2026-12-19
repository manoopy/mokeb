import fs from 'node:fs'
import path from 'node:path'
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import * as schema from './schema'
import { hashPassword } from '../utils/auth'

const dbPath = process.env.DB_PATH || './data/mokeb.db'
const resolvedPath = path.resolve(process.cwd(), dbPath)
fs.mkdirSync(path.dirname(resolvedPath), { recursive: true })

export const sqlite = new Database(resolvedPath)
sqlite.pragma('journal_mode = WAL')
sqlite.pragma('foreign_keys = ON')

export const db = drizzle(sqlite, { schema })

let initialized = false

export function ensureDatabaseReady() {
  if (initialized) return
  initialized = true

  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      id INTEGER PRIMARY KEY,
      mokeb_name TEXT NOT NULL DEFAULT 'موکب حضرت ابوالفضل (ع) - نجف اشرف',
      logo_data_url TEXT,
      active_event_id INTEGER
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'operator',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      year TEXT NOT NULL,
      description TEXT,
      is_locked INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS donors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phone TEXT,
      notes TEXT,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS open_accounts (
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
    );

    CREATE TABLE IF NOT EXISTS transactions (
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
    );

    CREATE TABLE IF NOT EXISTS inventory_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      unit TEXT NOT NULL DEFAULT 'کیلوگرم',
      notes TEXT,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS inventory_movements (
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
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id),
      action TEXT NOT NULL,
      entity TEXT NOT NULL,
      entity_id INTEGER,
      details TEXT,
      created_at INTEGER NOT NULL
    );
  `)

  const now = Date.now()

  // Seed default users if none exist
  const userCount = sqlite.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }
  if (userCount.c === 0) {
    const insertUser = sqlite.prepare(
      'INSERT INTO users (username, display_name, password_hash, role, is_active, created_at) VALUES (?, ?, ?, ?, 1, ?)'
    )
    insertUser.run('admin', 'مدیر موکب', hashPassword('admin1234'), 'admin', now)
    insertUser.run('operator', 'حسابدار موکب', hashPassword('123456'), 'operator', now)
  }

  // Seed default event if none exist
  const eventCount = sqlite.prepare('SELECT COUNT(*) as c FROM events').get() as { c: number }
  let activeEventId = 1
  if (eventCount.c === 0) {
    const info = sqlite.prepare(
      'INSERT INTO events (name, year, description, is_locked, created_at) VALUES (?, ?, ?, 0, ?)'
    ).run('اربعین ۱۴۰۴', '۱۴۰۴', 'حسابداری مراسم اربعین حسینی ۱۴۰۴ - نجف اشرف', now)
    activeEventId = Number(info.lastInsertRowid)
  } else {
    const firstEv = sqlite.prepare('SELECT id FROM events ORDER BY id DESC LIMIT 1').get() as { id: number }
    activeEventId = firstEv.id
  }

  // Seed settings
  const settingsRow = sqlite.prepare('SELECT id FROM settings WHERE id = 1').get()
  if (!settingsRow) {
    sqlite.prepare(
      'INSERT INTO settings (id, mokeb_name, logo_data_url, active_event_id) VALUES (1, ?, NULL, ?)'
    ).run('موکب حضرت ابوالفضل (ع) - نجف اشرف', activeEventId)
  }

  // Seed common inventory items
  const invCount = sqlite.prepare('SELECT COUNT(*) as c FROM inventory_items').get() as { c: number }
  if (invCount.c === 0) {
    const insItem = sqlite.prepare('INSERT INTO inventory_items (name, unit, notes, created_at) VALUES (?, ?, ?, ?)')
    insItem.run('برنج', 'کیلوگرم', 'برنج مصرفی اطعام', now)
    insItem.run('گوجه فرنگی', 'کیلوگرم', '', now)
    insItem.run('شکر', 'کیلوگرم', '', now)
    insItem.run('روغن', 'لیتر', '', now)
    insItem.run('پیاز', 'کیلوگرم', '', now)
    insItem.run('سیب زمینی', 'کیلوگرم', '', now)
  }
}

export function getDbPath() {
  return resolvedPath
}

ensureDatabaseReady()
