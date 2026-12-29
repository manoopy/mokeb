<template>
  <div class="space-y-5">
    <div class="flex flex-wrap items-center justify-between gap-3 no-print">
      <div>
        <div class="flex items-center gap-2">
          <h1 class="text-xl font-bold">فاکتور خرید و خرج روزانه (سبک اکسل)</h1>
          <PageHelp hash="inventory" />
        </div>
        <p class="text-sm text-slate-500 mt-0.5">
          ثبت فاکتور چندقلمی کالا یا هزینه‌های متفرقه (مثل کرایه، لیوان، شارژ) به صورت نقدی یا قرض/نسیه
        </p>
      </div>
      <div class="flex gap-2">
        <UButton icon="i-lucide-printer" color="neutral" variant="outline" label="چاپ فاکتور" @click="printInvoice" />
      </div>
    </div>

    <!-- Editing Banner -->
    <UAlert
      v-if="editingInvoiceId"
      color="warning"
      variant="subtle"
      icon="i-lucide-pencil"
      :title="`در حال ویرایش فاکتور شماره #${toPersianDigits(editingInvoiceId)}`"
      description="تغییرات شما جایگزین فاکتور قبلی شده و حساب مالی، نسیه و انبار نیز به‌روز می‌شوند."
      class="no-print"
    >
      <template #actions>
        <UButton size="xs" color="neutral" variant="soft" label="انصراف از ویرایش" @click="cancelEdit" />
      </template>
    </UAlert>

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
        <table class="w-full min-w-[680px] text-sm border-collapse border border-slate-300 dark:border-slate-700">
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
          v-if="editingInvoiceId"
          color="neutral"
          variant="ghost"
          label="انصراف از ویرایش"
          @click="cancelEdit"
        />
        <UButton
          v-if="!isEventLocked"
          color="primary"
          size="lg"
          icon="i-lucide-check-circle"
          :loading="saving"
          :label="editingInvoiceId ? 'ذخیره تغییرات فاکتور' : 'ثبت نهایی فاکتور در سیستم'"
          @click="submitInvoice"
        />
      </div>
    </UCard>

    <!-- Saved Invoices List -->
    <UCard class="no-print">
      <template #header>
        <div class="flex items-center justify-between">
          <h2 class="font-bold">فاکتورهای ثبت‌شده این مراسم</h2>
          <UBadge color="neutral" variant="subtle" size="xs">
            {{ toPersianDigits(savedInvoices?.length ?? 0) }} فاکتور
          </UBadge>
        </div>
      </template>

      <div v-if="pendingInvoices" class="py-8 text-center text-sm text-slate-500">
        <UIcon name="i-lucide-loader-2" class="w-5 h-5 inline animate-spin ml-2" />
        در حال بارگذاری...
      </div>
      <div v-else-if="!savedInvoices?.length" class="py-8 text-center text-sm text-slate-500">
        هنوز فاکتوری در این مراسم ثبت نشده است.
      </div>
      <div v-else class="overflow-x-auto">
        <table class="w-full min-w-[680px] text-sm text-right">
          <thead class="border-b border-slate-200 dark:border-slate-800 text-slate-500 text-xs whitespace-nowrap">
            <tr>
              <th class="py-2.5 px-2">شماره</th>
              <th class="py-2.5 px-2">تاریخ</th>
              <th class="py-2.5 px-2">فروشنده / مغازه</th>
              <th class="py-2.5 px-2">اقلام</th>
              <th class="py-2.5 px-2">جمع کل</th>
              <th class="py-2.5 px-2">وضعیت</th>
              <th class="py-2.5 px-2">عملیات</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <tr v-for="inv in savedInvoices" :key="inv.id" class="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
              <td class="py-2.5 px-2 tabular-nums font-bold">#{{ toPersianDigits(inv.id) }}</td>
              <td class="py-2.5 px-2 text-xs whitespace-nowrap">{{ getJalaliParts(inv.occurredAt).fullFa }}</td>
              <td class="py-2.5 px-2 font-medium">{{ inv.vendorName }}</td>
              <td class="py-2.5 px-2 text-xs text-slate-500">
                {{ toPersianDigits(inv.items.length) }} قلم
                ({{ inv.items.slice(0, 2).map((i) => i.name).join('، ') }}{{ inv.items.length > 2 ? '...' : '' }})
              </td>
              <td class="py-2.5 px-2 font-bold tabular-nums">{{ formatMoney(inv.totalAmount, inv.currency) }}</td>
              <td class="py-2.5 px-2">
                <UBadge v-if="inv.paymentStatus === 'paid'" color="success" variant="subtle" size="xs">نقدی (پرداخت‌شده)</UBadge>
                <UBadge v-else-if="inv.paymentStatus === 'unpaid'" color="error" variant="subtle" size="xs">نسیه / قرض</UBadge>
                <UBadge v-else color="warning" variant="subtle" size="xs">علی‌الحساب</UBadge>
              </td>
              <td class="py-2.5 px-2">
                <div class="flex gap-1.5">
                  <UButton size="xs" variant="soft" color="neutral" icon="i-lucide-eye" label="مشاهده / چاپ" @click="viewInvoice(inv)" />
                  <UButton
                    v-if="!isEventLocked"
                    size="xs"
                    variant="outline"
                    color="neutral"
                    icon="i-lucide-pencil"
                    label="ویرایش"
                    @click="startEditInvoice(inv)"
                  />
                  <UButton
                    v-if="isAdmin && !isEventLocked"
                    size="xs"
                    variant="ghost"
                    color="error"
                    icon="i-lucide-trash-2"
                    title="حذف کامل فاکتور"
                    @click="askDeleteInvoice(inv)"
                  />
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </UCard>

    <!-- View Saved Invoice Modal -->
    <UModal v-model:open="viewModalOpen" :title="`فاکتور شماره #${toPersianDigits(selectedInvoice?.id ?? 0)}`">
      <template #body>
        <div v-if="selectedInvoice" class="space-y-4">
          <div class="flex justify-between text-xs border-b border-slate-200 dark:border-slate-800 pb-2">
            <div>
              <div class="font-bold text-sm">{{ settings?.mokebName }} — {{ activeEvent?.name }}</div>
              <div class="text-slate-500 mt-0.5">فروشنده: {{ selectedInvoice.vendorName }}</div>
            </div>
            <div class="text-slate-500">{{ getJalaliParts(selectedInvoice.occurredAt).fullFa }}</div>
          </div>

          <div class="overflow-x-auto">
            <table class="w-full text-xs border-collapse border border-slate-300 dark:border-slate-700">
              <thead>
                <tr class="bg-amber-100 dark:bg-amber-950/70 font-bold">
                  <th class="border border-slate-300 dark:border-slate-700 p-1.5 text-center">ردیف</th>
                  <th class="border border-slate-300 dark:border-slate-700 p-1.5 text-right">کالا / شرح</th>
                  <th class="border border-slate-300 dark:border-slate-700 p-1.5 text-center">فی</th>
                  <th class="border border-slate-300 dark:border-slate-700 p-1.5 text-center">تعداد</th>
                  <th class="border border-slate-300 dark:border-slate-700 p-1.5 text-center">جمع</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(it, idx) in selectedInvoice.items" :key="idx">
                  <td class="border border-slate-300 dark:border-slate-700 p-1.5 text-center">{{ toPersianDigits(idx + 1) }}</td>
                  <td class="border border-slate-300 dark:border-slate-700 p-1.5">{{ it.name }}</td>
                  <td class="border border-slate-300 dark:border-slate-700 p-1.5 text-center tabular-nums" dir="ltr">{{ Number(it.unitPrice || 0).toLocaleString('en-US') }}</td>
                  <td class="border border-slate-300 dark:border-slate-700 p-1.5 text-center tabular-nums" dir="ltr">{{ it.quantity }}</td>
                  <td class="border border-slate-300 dark:border-slate-700 p-1.5 text-center font-bold tabular-nums" dir="ltr">{{ Number(it.lineTotal || 0).toLocaleString('en-US') }}</td>
                </tr>
              </tbody>
              <tfoot>
                <tr class="bg-slate-100 dark:bg-slate-800 font-bold">
                  <td colspan="4" class="border border-slate-300 dark:border-slate-700 p-1.5 text-center">جمع کل</td>
                  <td class="border border-slate-300 dark:border-slate-700 p-1.5 text-center tabular-nums" dir="ltr">
                    {{ formatMoney(selectedInvoice.totalAmount, selectedInvoice.currency) }}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          <div class="flex justify-end gap-2 no-print">
            <UButton color="neutral" variant="ghost" label="بستن" @click="viewModalOpen = false" />
            <UButton icon="i-lucide-printer" color="primary" label="چاپ" @click="printInvoice" />
          </div>
        </div>
      </template>
    </UModal>
    <!-- Confirm Delete Invoice Modal -->
    <UModal v-model:open="confirmDeleteOpen" title="تایید حذف کامل فاکتور">
      <template #body>
        <div class="space-y-4 text-sm">
          <UAlert
            color="error"
            variant="subtle"
            icon="i-lucide-alert-triangle"
            :title="`آیا از حذف فاکتور شماره #${toPersianDigits(invoiceToDelete?.id ?? 0)} مطمئن هستید؟`"
            description="با حذف این فاکتور، سند فاکتور، تراکنش مالی آن در صندوق، بدهی نسیه به فروشنده و ورود کالاهای آن به انبار همگی با هم حذف می‌شوند."
          />
          <div class="flex justify-end gap-2">
            <UButton color="neutral" variant="ghost" label="انصراف" @click="confirmDeleteOpen = false" />
            <UButton color="error" :loading="deleting" label="بله، فاکتور حذف شود" @click="confirmDeleteInvoice" />
          </div>
        </div>
      </template>
    </UModal>
  </div>
</template>

<script setup lang="ts">
import { CURRENCY_META, formatMoney, getJalaliParts, parseJalaliDateTimeToMs, toPersianDigits, type CurrencyCode } from '~~/shared/utils/format'

const toast = useToast()
const { settings, activeEvent, activeEventId, isAdmin, isEventLocked } = useAppContext()

const { data: existingItems } = await useFetch('/api/inventory/items', {
  query: computed(() => ({ eventId: activeEventId.value }))
})

const { data: savedInvoices, pending: pendingInvoices, refresh: refreshInvoices } = await useFetch('/api/inventory/invoices', {
  query: computed(() => ({ eventId: activeEventId.value })),
  watch: [activeEventId]
})

const viewModalOpen = ref(false)
type SavedInvoice = NonNullable<typeof savedInvoices.value>[number]
const selectedInvoice = ref<SavedInvoice | null>(null)
function viewInvoice(inv: SavedInvoice) {
  selectedInvoice.value = inv
  viewModalOpen.value = true
}

const editingInvoiceId = ref<number | null>(null)

function resetForm() {
  editingInvoiceId.value = null
  invoiceDate.value = getJalaliParts(Date.now()).jalaliDate
  lines.value = [
    { itemId: null, itemName: '', unit: 'عدد', unitPrice: 0, quantity: 1, isInventory: true },
    { itemId: null, itemName: '', unit: 'عدد', unitPrice: 0, quantity: 1, isInventory: true }
  ]
  vendorName.value = ''
  vendorPhone.value = ''
  paidNow.value = 0
  paymentStatus.value = 'paid'
  description.value = ''
}

function startEditInvoice(inv: SavedInvoice) {
  editingInvoiceId.value = inv.id
  invoiceDate.value = inv.jalaliDate
  currency.value = inv.currency
  paymentStatus.value = inv.paymentStatus
  vendorName.value = inv.vendorName
  vendorPhone.value = inv.vendorPhone || ''
  paidNow.value = inv.paidNow
  description.value = inv.description || ''
  lines.value = inv.items.map((it: { itemId?: number | null; name: string; unit: string; unitPrice: number; quantity: number; isInventory: boolean }) => ({
    itemId: it.itemId ?? null,
    itemName: it.name,
    unit: it.unit || 'عدد',
    unitPrice: Number(it.unitPrice || 0),
    quantity: Number(it.quantity || 1),
    isInventory: it.isInventory !== false
  }))
  if (typeof window !== 'undefined') {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
}

function cancelEdit() {
  resetForm()
}

const confirmDeleteOpen = ref(false)
const deleting = ref(false)
const invoiceToDelete = ref<SavedInvoice | null>(null)

function askDeleteInvoice(inv: SavedInvoice) {
  invoiceToDelete.value = inv
  confirmDeleteOpen.value = true
}

async function confirmDeleteInvoice() {
  if (!invoiceToDelete.value) return
  deleting.value = true
  try {
    await $fetch(`/api/inventory/invoices/${invoiceToDelete.value.id}`, { method: 'DELETE' })
    toast.add({ title: `فاکتور #${toPersianDigits(invoiceToDelete.value.id)} به صورت کامل حذف شد`, color: 'success' })
    confirmDeleteOpen.value = false
    if (editingInvoiceId.value === invoiceToDelete.value.id) {
      resetForm()
    }
    await refreshInvoices()
  } catch (err: unknown) {
    const e = err as { data?: { statusMessage?: string } }
    toast.add({ title: e?.data?.statusMessage || 'خطا در حذف فاکتور', color: 'error' })
  } finally {
    deleting.value = false
  }
}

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
    const payload = {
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

    if (editingInvoiceId.value) {
      await $fetch(`/api/inventory/invoices/${editingInvoiceId.value}`, {
        method: 'PUT',
        body: payload
      })
      toast.add({ title: `فاکتور #${toPersianDigits(editingInvoiceId.value)} با موفقیت ویرایش شد`, color: 'success' })
    } else {
      await $fetch('/api/inventory/invoice', {
        method: 'POST',
        body: payload
      })
      toast.add({ title: 'فاکتور با موفقیت ثبت شد و در لیست پایین قابل مشاهده است', color: 'success' })
    }

    await refreshInvoices()
    resetForm()
  } catch (err: unknown) {
    const e = err as { data?: { statusMessage?: string } }
    toast.add({ title: e?.data?.statusMessage || 'خطا در ثبت فاکتور', color: 'error' })
  } finally {
    saving.value = false
  }
}
</script>
