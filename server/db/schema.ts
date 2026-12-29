import { sqliteTable, text, integer, real } from 'drizzle-orm/sqlite-core'

export const settings = sqliteTable('settings', {
  id: integer('id').primaryKey(),
  mokebName: text('mokeb_name').notNull().default('موکب حضرت ابوالفضل (ع) - نجف اشرف'),
  logoDataUrl: text('logo_data_url'),
  activeEventId: integer('active_event_id')
})

export const users = sqliteTable('users', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  username: text('username').notNull().unique(),
  displayName: text('display_name').notNull(),
  passwordHash: text('password_hash').notNull(),
  role: text('role', { enum: ['admin', 'operator'] }).notNull().default('operator'),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  createdAt: integer('created_at').notNull()
})

export const events = sqliteTable('events', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  year: text('year').notNull(),
  description: text('description'),
  isLocked: integer('is_locked', { mode: 'boolean' }).notNull().default(false),
  createdAt: integer('created_at').notNull()
})

export const donors = sqliteTable('donors', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  phone: text('phone'),
  notes: text('notes'),
  createdAt: integer('created_at').notNull()
})

export const openAccounts = sqliteTable('open_accounts', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  eventId: integer('event_id').notNull().references(() => events.id),
  type: text('type', {
    enum: ['equipment_payable', 'equipment_receivable', 'unpaid_invoice', 'loan_given', 'loan_received']
  }).notNull(),
  side: text('side', { enum: ['receivable', 'payable'] }).notNull(),
  title: text('title').notNull(),
  counterpartyName: text('counterparty_name').notNull(),
  counterpartyPhone: text('counterparty_phone'),
  currency: text('currency', { enum: ['IRR', 'USD', 'IQD'] }).notNull(),
  totalAmount: integer('total_amount').notNull(),
  paidAmount: integer('paid_amount').notNull().default(0),
  status: text('status', { enum: ['open', 'settled'] }).notNull().default('open'),
  dueJalaliDate: text('due_jalali_date'),
  notes: text('notes'),
  occurredAt: integer('occurred_at').notNull(),
  jalaliDate: text('jalali_date').notNull(),
  createdById: integer('created_by_id').references(() => users.id),
  createdAt: integer('created_at').notNull()
})

export const transactions = sqliteTable('transactions', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  eventId: integer('event_id').notNull().references(() => events.id),
  currency: text('currency', { enum: ['IRR', 'USD', 'IQD'] }).notNull(),
  direction: text('direction', { enum: ['in', 'out'] }).notNull(),
  category: text('category', {
    enum: [
      'donation',
      'daily_expense',
      'equipment_purchase',
      'equipment_sale',
      'loan_given',
      'loan_received',
      'loan_repayment',
      'debt_payment',
      'receivable_collection',
      'other'
    ]
  }).notNull(),
  amount: integer('amount').notNull(),
  personName: text('person_name').notNull(),
  donorId: integer('donor_id').references(() => donors.id),
  openAccountId: integer('open_account_id').references(() => openAccounts.id),
  invoiceId: integer('invoice_id'),
  description: text('description'),
  occurredAt: integer('occurred_at').notNull(),
  jalaliDate: text('jalali_date').notNull(),
  createdById: integer('created_by_id').references(() => users.id),
  createdAt: integer('created_at').notNull()
})

export const inventoryItems = sqliteTable('inventory_items', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull().unique(),
  unit: text('unit').notNull().default('کیلوگرم'),
  notes: text('notes'),
  createdAt: integer('created_at').notNull()
})

export const inventoryMovements = sqliteTable('inventory_movements', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  eventId: integer('event_id').notNull().references(() => events.id),
  itemId: integer('item_id').notNull().references(() => inventoryItems.id),
  type: text('type', { enum: ['in', 'out'] }).notNull(),
  quantity: real('quantity').notNull(),
  unitPrice: integer('unit_price'),
  totalPrice: integer('total_price'),
  currency: text('currency', { enum: ['IRR', 'USD', 'IQD'] }),
  vendorName: text('vendor_name'),
  paymentStatus: text('payment_status', { enum: ['paid', 'unpaid', 'partial', 'none'] }).notNull().default('none'),
  openAccountId: integer('open_account_id').references(() => openAccounts.id),
  invoiceId: integer('invoice_id'),
  description: text('description'),
  occurredAt: integer('occurred_at').notNull(),
  jalaliDate: text('jalali_date').notNull(),
  createdById: integer('created_by_id').references(() => users.id),
  createdAt: integer('created_at').notNull()
})

export const invoices = sqliteTable('invoices', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  eventId: integer('event_id').notNull().references(() => events.id),
  vendorName: text('vendor_name').notNull(),
  vendorPhone: text('vendor_phone'),
  currency: text('currency', { enum: ['IRR', 'USD', 'IQD'] }).notNull(),
  paymentStatus: text('payment_status', { enum: ['paid', 'unpaid', 'partial'] }).notNull(),
  paidNow: integer('paid_now').notNull().default(0),
  totalAmount: integer('total_amount').notNull(),
  openAccountId: integer('open_account_id').references(() => openAccounts.id),
  itemsJson: text('items_json').notNull(),
  description: text('description'),
  occurredAt: integer('occurred_at').notNull(),
  jalaliDate: text('jalali_date').notNull(),
  createdById: integer('created_by_id').references(() => users.id),
  createdAt: integer('created_at').notNull()
})

export const auditLogs = sqliteTable('audit_logs', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  userId: integer('user_id').references(() => users.id),
  action: text('action').notNull(),
  entity: text('entity').notNull(),
  entityId: integer('entity_id'),
  details: text('details'),
  createdAt: integer('created_at').notNull()
})
