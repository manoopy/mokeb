<template>
  <div class="space-y-5">
    <div class="flex flex-wrap items-center justify-between gap-3 no-print">
      <div>
        <h1 class="text-xl font-bold">فاکتور خرید و خرج روزانه (سبک اکسل)</h1>
        <p class="text-sm text-slate-500 mt-0.5">
          ثبت فاکتور چندقلمی کالا یا هزینه‌های متفرقه (مثل کرایه، لیوان، شارژ) به صورت نقدی یا قرض/نسیه
        </p>
      </div>
      <div class="flex gap-2">
        <UButton icon="i-lucide-printer" color="neutral" variant="outline" label="چاپ فاکتور" @click="printInvoice" />
      </div>
    </div>

    <!-- Printable Invoice Sheet -->
    <UCard class="overflow-hidden">
      <!-- Invoice Title Header (matches client's sample sheet) -->
      <div class="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-slate-200 dark:border-slate-800">
        <div class="flex items-center gap-3">
          <img v-if="settings?.logoDataUrl" :src="settings.logoDataUrl" class="w-12 h-12 rounded-xl object-cover border border-slate-200">
          <div>
            <h2 class="text-base sm:text-lg font-extrabold">
              خرج‌های روزانه در {{ activeEvent?.name || 'مراسم' }} ({{ settings?.mokebName || 'موکب' }})
            </h2>
            <p class="text-xs text-slate-500 mt-0.5">
              تاریخ فاکتور: {{ selectedDateLabel }}
            </p>
          </div>
        </div>
        <div class="w-48 no-print">
          <JalaliDatePicker v-model="invoiceDate" />
        </div>
      </div>

      <!-- Excel-like Table -->
      <div class="overflow-x-auto">
        <table class="w-full text-sm border-collapse border border-slate-300 dark:border-slate-700">
          <thead>
            <tr class="bg-amber-100 dark:bg-amber-950/70 text-slate-900 dark:text-amber-100 text-xs sm:text-sm font-bold">
              <th class="border border-slate-300 dark:border-slate-700 py-2.5 px-2 w-12 text-center">ردیف</th>
              <th class="border border-slate-300 dark:border-slate-700 py-2.5 px-3 text-right min-w-44">خرید کالا / شرح خرج</th>
              <th class="border border-slate-300 dark:border-slate-700 py-2.5 px-2 w-36 text-center no-print">نوع ردیف</th>
              <th class="border border-slate-300 dark:border-slate-700 py-2.5 px-2 w-36 text-center">مبلغ (فی)</th>
              <th class="border border-slate-300 dark:border-slate-700 py-2.5 px-2 w-28 text-center">تعداد / مقدار</th>
              <th class="border border-slate-300 dark:border-slate-700 py-2.5 px-3 w-40 text-center">جمع</th>
              <th class="border border-slate-300 dark:border-slate-700 py-2.5 px-2 w-12 text-center no-print">حذف</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="(line, idx) in lines"
              :key="idx"
              class="hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
            >
              <td class="border border-slate-300 dark:border-slate-700 py-1.5 px-2 text-center font-bold tabular-nums">
                {{ toPersianDigits(idx + 1) }}
              </td>
              <td class="border border-slate-300 dark:border-slate-700 py-1.5 px-2">
                <input
                  v-model="line.itemName"
                  list="mokeb-items-datalist"
                  type="text"
                  placeholder="مثلاً گوجه فرنگی، لیوان، کرایه..."
                  class="w-full bg-transparent outline-none text-sm font-medium px-1 py-1"
                  @change="onItemNameChange(line)"
                >
              </td>
              <td class="border border-slate-300 dark:border-slate-700 py-1.5 px-2 text-center no-print">
                <USelect
                  v-model="line.isInventory"
                  :items="[
                    { label: 'کالا (انبار)', value: true },
                    { label: 'خرج متفرقه', value: false }
                  ]"
                  value-key="value"
                  label-key="label"
                  size="xs"
                  class="w-full"
                />
              </td>
              <td class="border border-slate-300 dark:border-slate-700 py-1.5 px-2">
                <input
                  v-model.number="line.unitPrice"
                  type="number"
                  min="0"
                  dir="ltr"
                  placeholder="0"
                  class="w-full bg-transparent outline-none text-center font-mono text-sm px-1 py-1 tabular-nums"
                >
              </td>
              <td class="border border-slate-300 dark:border-slate-700 py-1.5 px-2">
                <input
                  v-model.number="line.quantity"
                  type="number"
                  step="0.01"
                  min="0"
                  dir="ltr"
                  placeholder="1"
                  class="w-full bg-transparent outline-none text-center font-mono text-sm px-1 py-1 tabular-nums"
                >
              </td>
              <td class="border border-slate-300 dark:border-slate-700 py-1.5 px-3 text-center font-bold tabular-nums" dir="ltr">
                {{ formatRowTotal(line) }}
              </td>
              <td class="border border-slate-300 dark:border-slate-700 py-1.5 px-1 text-center no-print">
                <UButton
                  v-if="lines.length > 1"
                  icon="i-lucide-trash-2"
                  size="xs"
                  color="error"
                  variant="ghost"
                  @click="lines.splice(idx, 1)"
                />
              </td>
            </tr>
          </tbody>
          <tfoot>
            <tr class="bg-slate-100 dark:bg-slate-800/80 font-extrabold text-sm">
              <td colspan="4" class="border border-slate-300 dark:border-slate-700 py-2.5 px-3 text-center">
                جمع کل فاکتور ({{ CURRENCY_META[currency].unit }})
              </td>
              <td class="border border-slate-300 dark:border-slate-700 py-2.5 px-2 text-center tabular-nums text-xs text-slate-600 dark:text-slate-300">
                {{ toPersianDigits(lines.length) }} ردیف
              </td>
              <td class="border border-slate-300 dark:border-slate-700 py-2.5 px-3 text-center text-base text-primary-700 dark:text-primary-300 tabular-nums" dir="ltr">
                {{ grandTotal.toLocaleString('en-US') }}
              </td>
              <td class="border border-slate-300 dark:border-slate-700 no-print" />
            </tr>
          </tfoot>
        </table>

        <datalist id="mokeb-items-datalist">
          <option v-for="it in existingItems ?? []" :key="it.id" :value="it.name" />
          <option value="کرایه" />
          <option value="لیوان یک‌بارمصرف" />
          <option value="قاشق یک‌بارمصرف" />
          <option value="شارژ تلفن" />
          <option value="آب معدنی" />
          <option value="نان" />
          <option value="رب گوجه" />
        </datalist>
      </div>

      <div class="mt-3 flex flex-wrap items-center justify-between gap-2 no-print">
        <UButton
          icon="i-lucide-plus"
          color="neutral"
          variant="soft"
          size="sm"
          label="افزودن ردیف جدید"
          @click="addLine"
        />
        <span class="text-xs text-slate-500">
          اگر کالای جدیدی بنویسید و روی «کالا (انبار)» باشد، خودکار به لیست انبار اضافه می‌شود.
        </span>
      </div>

      <!-- Payment & Shopkeeper Section -->
      <div class="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 no-print">
        <UFormField label="ارز فاکتور">
          <USelect
            v-model="currency"
            :items="[
              { label: 'تومان (IRR)', value: 'IRR' },
              { label: 'دینار (IQD)', value: 'IQD' },
              { label: 'دلار (USD)', value: 'USD' }
            ]"
            value-key="value"
            label-key="label"
            class="w-full"
          />
        </UFormField>

        <UFormField label="وضعیت پرداخت">
          <USelect
            v-model="paymentStatus"
            :items="[
              { label: 'نقدی (پرداخت‌شده)', value: 'paid' },
              { label: 'قرض / نسیه (پرداخت‌نشده)', value: 'unpaid' },
              { label: 'پرداخت جزئی (علی‌الحساب)', value: 'partial' }
            ]"
            value-key="value"
            label-key="label"
            class="w-full"
          />
        </UFormField>

        <UFormField :label="paymentStatus === 'paid' ? 'نام مغازه / فروشنده (اختیاری)' : 'نام مغازه‌دار / طلبکار (الزامی)'">
          <UInput v-model="vendorName" placeholder="مثلاً مغازه آقای نورمحمدی" class="w-full" />
        </UFormField>

        <UFormField label="شماره تماس فروشنده (اختیاری)">
          <UInput v-model="vendorPhone" dir="ltr" placeholder="0912..." class="w-full" />
        </UFormField>
      </div>

      <div v-if="paymentStatus === 'partial'" class="mt-4 max-w-xs no-print">
        <UFormField label="مبلغ پرداخت‌شده الان">
          <MoneyInput v-model="paidNow" :currency="currency" :max="grandTotal" />
        </UFormField>
      </div>

      <div class="mt-4 no-print">
        <UFormField label="توضیحات فاکتور (اختیاری)">
          <UInput v-model="description" placeholder="شرح تکمیلی..." class="w-full" />
        </UFormField>
      </div>

      <div class="mt-6 flex flex-wrap items-center justify-end gap-3 no-print">
        <UButton
          v-if="!isEventLocked"
          color="primary"
          size="lg"
          icon="i-lucide-check-circle"
          :loading="saving"
          label="ثبت نهایی فاکتور در سیستم"
          @click="submitInvoice"
        />
      </div>
    </UCard>
  </div>
</template>

<script setup lang="ts">
import { CURRENCY_META, getJalaliParts, parseJalaliDateTimeToMs, toPersianDigits, type CurrencyCode } from '~~/shared/utils/format'

const toast = useToast()
const { settings, activeEvent, activeEventId, isEventLocked } = useAppContext()

const { data: existingItems } = await useFetch('/api/inventory/items', {
  query: computed(() => ({ eventId: activeEventId.value }))
})

interface InvoiceRow {
  itemId: number | null
  itemName: string
  unit: string
  unitPrice: number
  quantity: number
  isInventory: boolean
}

const nowParts = getJalaliParts(Date.now())
const invoiceDate = ref(nowParts.jalaliDate)
const selectedDateLabel = computed(() => {
  const { occurredAt } = parseJalaliDateTimeToMs(invoiceDate.value)
  const p = getJalaliParts(occurredAt)
  return `${p.weekday} ${p.jalaliDateFa}`
})

const currency = ref<CurrencyCode>('IRR')
const paymentStatus = ref<'paid' | 'unpaid' | 'partial'>('paid')
const vendorName = ref('')
const vendorPhone = ref('')
const paidNow = ref(0)
const description = ref('')
const saving = ref(false)

const lines = ref<InvoiceRow[]>([
  { itemId: null, itemName: '', unit: 'عدد', unitPrice: 0, quantity: 1, isInventory: true },
  { itemId: null, itemName: '', unit: 'عدد', unitPrice: 0, quantity: 1, isInventory: true },
  { itemId: null, itemName: '', unit: 'عدد', unitPrice: 0, quantity: 1, isInventory: true }
])

function addLine() {
  lines.value.push({ itemId: null, itemName: '', unit: 'عدد', unitPrice: 0, quantity: 1, isInventory: true })
}

function onItemNameChange(line: InvoiceRow) {
  const name = line.itemName.trim()
  const found = existingItems.value?.find((i) => i.name.trim() === name)
  if (found) {
    line.itemId = found.id
    line.unit = found.unit
    line.isInventory = true
  } else {
    line.itemId = null
    if (name.includes('کرایه') || name.includes('شارژ') || name.includes('تاکسی')) {
      line.isInventory = false
    }
  }
}

function rowTotal(line: InvoiceRow): number {
  return Math.round((Number(line.unitPrice) || 0) * (Number(line.quantity) || 0))
}

function formatRowTotal(line: InvoiceRow): string {
  return rowTotal(line).toLocaleString('en-US')
}

const grandTotal = computed(() => lines.value.reduce((sum, l) => sum + rowTotal(l), 0))

function printInvoice() {
  if (typeof window !== 'undefined') window.print()
}

async function submitInvoice() {
  const activeLines = lines.value.filter((l) => l.itemName.trim() !== '')
  if (activeLines.length === 0) {
    toast.add({ title: 'حداقل یک ردیف کالا یا خرج را پر کنید', color: 'error' })
    return
  }
  if (paymentStatus.value !== 'paid' && !vendorName.value.trim()) {
    toast.add({ title: 'برای فاکتور قرض/نسیه، نام مغازه‌دار الزامی است', color: 'error' })
    return
  }

  saving.value = true
  try {
    await $fetch('/api/inventory/invoice', {
      method: 'POST',
      body: {
        eventId: activeEventId.value,
        vendorName: vendorName.value.trim() || 'خرید روزانه',
        vendorPhone: vendorPhone.value.trim(),
        currency: currency.value,
        paymentStatus: paymentStatus.value,
        paidNow: paidNow.value,
        totalPrice: grandTotal.value,
        jalaliDate: invoiceDate.value,
        description: description.value,
        items: activeLines.map((l) => ({
          itemId: l.itemId,
          itemName: l.itemName.trim(),
          unit: l.unit,
          quantity: Number(l.quantity),
          unitPrice: Number(l.unitPrice),
          lineTotal: rowTotal(l),
          isInventory: l.isInventory
        }))
      }
    })
    toast.add({ title: 'فاکتور با موفقیت ثبت شد', color: 'success' })
    lines.value = [
      { itemId: null, itemName: '', unit: 'عدد', unitPrice: 0, quantity: 1, isInventory: true },
      { itemId: null, itemName: '', unit: 'عدد', unitPrice: 0, quantity: 1, isInventory: true }
    ]
    vendorName.value = ''
    vendorPhone.value = ''
    paidNow.value = 0
    description.value = ''
  } catch (err: unknown) {
    const e = err as { data?: { statusMessage?: string } }
    toast.add({ title: e?.data?.statusMessage || 'خطا در ثبت فاکتور', color: 'error' })
  } finally {
    saving.value = false
  }
}
</script>
