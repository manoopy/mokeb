import jalaali from 'jalaali-js'

export type CurrencyCode = 'IRR' | 'USD' | 'IQD'

export const CURRENCY_META: Record<CurrencyCode, { label: string; unit: string; color: string; badgeColor: 'success' | 'info' | 'warning' }> = {
  IRR: { label: 'تومان', unit: 'تومان', color: 'emerald', badgeColor: 'success' },
  USD: { label: 'دلار', unit: 'دلار', color: 'sky', badgeColor: 'info' },
  IQD: { label: 'دینار', unit: 'دینار', color: 'amber', badgeColor: 'warning' }
}

export const CATEGORY_LABELS: Record<string, string> = {
  donation: 'تبرع و کمک مردمی',
  daily_expense: 'خرید و هزینه روزانه',
  equipment_purchase: 'خرید وسایل / تجهیزات',
  equipment_sale: 'فروش وسایل / تجهیزات',
  loan_given: 'قرض دادن',
  loan_received: 'قرض گرفتن / علی‌الحساب',
  loan_repayment: 'بازپرداخت قرض',
  debt_payment: 'پرداخت قسط / بدهی / فاکتور',
  receivable_collection: 'دریافت قسط / طلب',
  other: 'سایر'
}

export const OPEN_ACCOUNT_TYPE_LABELS: Record<string, string> = {
  equipment_payable: 'خرید قسطی وسایل (بدهی)',
  equipment_receivable: 'فروش قسطی وسایل (طلب)',
  unpaid_invoice: 'فاکتور پرداخت‌نشده / علی‌الحساب',
  loan_given: 'قرض داده شده (طلب ما)',
  loan_received: 'قرض گرفته شده (بدهی ما)'
}

export function toPersianDigits(input: string | number): string {
  const map = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹']
  return String(input).replace(/\d/g, (d) => map[Number(d)] ?? d)
}

export function toAsciiDigits(input: string): string {
  return input
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
}

export function formatMoney(amount: number | null | undefined, currency?: CurrencyCode): string {
  const num = Math.round(Number(amount ?? 0))
  const formatted = num.toLocaleString('fa-IR')
  return currency ? `${formatted} ${CURRENCY_META[currency].unit}` : formatted
}

export function formatNumber(val: number | null | undefined): string {
  return Number(val ?? 0).toLocaleString('fa-IR')
}

const WEEKDAYS_FA = ['یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه', 'شنبه']

export function getJalaliParts(timestampMs: number) {
  const d = new Date(timestampMs)
  const { jy, jm, jd } = jalaali.toJalaali(d)
  const pad = (n: number) => String(n).padStart(2, '0')
  const jalaliDate = `${jy}/${pad(jm)}/${pad(jd)}`
  const timeStr = `${pad(d.getHours())}:${pad(d.getMinutes())}`
  const weekday = WEEKDAYS_FA[d.getDay()] ?? ''
  return {
    jy,
    jm,
    jd,
    jalaliDate,
    jalaliDateFa: toPersianDigits(jalaliDate),
    timeStr,
    timeFa: toPersianDigits(timeStr),
    weekday,
    fullFa: `${weekday} ${toPersianDigits(jalaliDate)} - ساعت ${toPersianDigits(timeStr)}`
  }
}

export function parseJalaliDateTimeToMs(jalaliDateStr: string, timeStr = '12:00'): { occurredAt: number; jalaliDate: string } {
  const cleanDate = toAsciiDigits(jalaliDateStr).trim().replace(/-/g, '/')
  const parts = cleanDate.split('/').map((p) => parseInt(p, 10))
  if (parts.length !== 3 || parts.some(Number.isNaN)) {
    const now = Date.now()
    return { occurredAt: now, jalaliDate: getJalaliParts(now).jalaliDate }
  }
  const [jy, jm, jd] = parts as [number, number, number]
  const { gy, gm, gd } = jalaali.toGregorian(jy, jm, jd)
  const cleanTime = toAsciiDigits(timeStr).trim()
  const [hhRaw, mmRaw] = cleanTime.split(':').map((p) => parseInt(p, 10))
  const hh = Number.isNaN(hhRaw) ? 12 : hhRaw
  const mm = Number.isNaN(mmRaw) ? 0 : mmRaw
  const dt = new Date(gy, gm - 1, gd, hh, mm, 0, 0)
  const pad = (n: number) => String(n).padStart(2, '0')
  return {
    occurredAt: dt.getTime(),
    jalaliDate: `${jy}/${pad(jm)}/${pad(jd)}`
  }
}
