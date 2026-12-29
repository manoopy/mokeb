<template>
  <div class="space-y-5">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <div class="flex items-center gap-2">
          <h1 class="text-xl font-bold">حساب‌های ارزی (دلار، دینار، تومان)</h1>
          <PageHelp hash="currencies" />
        </div>
        <p class="text-sm text-slate-500 mt-0.5">ثبت و گزارش‌گیری مجزا برای هر ارز با تاریخ، روز و ساعت دقیق</p>
      </div>
      <div class="flex flex-wrap gap-2 no-print">
        <UButton
          icon="i-lucide-download"
          color="neutral"
          variant="outline"
          label="خروجی اکسل (CSV)"
          @click="exportCsv"
        />
        <UButton
          v-if="!isEventLocked"
          icon="i-lucide-arrow-left-right"
          color="neutral"
          variant="soft"
          label="تبدیل ارز (صرافی)"
          @click="openExchangeModal"
        />
        <UButton
          v-if="!isEventLocked"
          icon="i-lucide-plus"
          color="primary"
          label="ثبت تراکنش جدید"
          @click="openModal()"
        />
      </div>
    </div>

    <!-- Currency Tabs -->
    <div class="flex flex-wrap gap-2 no-print">
      <UButton
        v-for="tab in currencyTabs"
        :key="tab.value"
        :color="selectedCurrency === tab.value ? 'primary' : 'neutral'"
        :variant="selectedCurrency === tab.value ? 'solid' : 'outline'"
        :label="tab.label"
        @click="selectedCurrency = tab.value"
      />
    </div>

    <!-- Date Range & Search Filters -->
    <UCard class="no-print">
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <UFormField label="از تاریخ (شمسی)">
          <JalaliDatePicker v-model="fromDate" placeholder="از تاریخ..." clearable />
        </UFormField>
        <UFormField label="تا تاریخ (شمسی)">
          <JalaliDatePicker v-model="toDate" placeholder="تا تاریخ..." clearable />
        </UFormField>
        <UFormField label="نوع تراکنش">
          <USelect
            v-model="directionFilter"
            :items="[
              { label: 'همه', value: 'all' },
              { label: 'ورودی (دریافت)', value: 'in' },
              { label: 'خروجی (پرداخت/خرج)', value: 'out' }
            ]"
            value-key="value"
            label-key="label"
            class="w-full"
          />
        </UFormField>
        <UFormField label="جستجوی شخص / شرح">
          <UInput v-model="search" placeholder="نام شخص یا توضیح..." icon="i-lucide-search" class="w-full" />
        </UFormField>
        <div class="flex items-end gap-2">
          <UButton color="neutral" variant="soft" label="پاک کردن فیلتر" @click="clearFilters" />
        </div>
      </div>
      <div class="flex flex-wrap items-center gap-2 mt-3 pt-3 border-t border-slate-100 dark:border-slate-800">
        <span class="text-xs text-slate-500">بازه سریع:</span>
        <UButton size="xs" variant="outline" color="neutral" label="امروز" @click="setQuickRange(0)" />
        <UButton size="xs" variant="outline" color="neutral" label="۷ روز اخیر" @click="setQuickRange(6)" />
        <UButton size="xs" variant="outline" color="neutral" label="۳۰ روز اخیر" @click="setQuickRange(29)" />
      </div>
    </UCard>

    <!-- Summary Cards for Filtered Range -->
    <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
      <UCard v-for="cur in visibleCurrencies" :key="cur">
        <div class="text-xs text-slate-500 mb-1">خلاصه {{ CURRENCY_META[cur].label }} در بازه انتخابی</div>
        <div class="text-lg font-bold tabular-nums mb-2">
          موجودی: {{ formatMoney(data?.summary?.[cur]?.balance ?? 0, cur) }}
        </div>
        <div class="flex justify-between text-xs">
          <span class="text-emerald-600 tabular-nums">ورودی: +{{ formatMoney(data?.summary?.[cur]?.in ?? 0) }}</span>
          <span class="text-rose-600 tabular-nums">خروجی: -{{ formatMoney(data?.summary?.[cur]?.out ?? 0) }}</span>
        </div>
      </UCard>
    </div>

    <!-- Transactions Table -->
    <UCard>
      <template #header>
        <div class="flex items-center justify-between text-sm">
          <span class="font-bold">لیست تراکنش‌ها</span>
          <UBadge color="neutral" variant="subtle" size="xs">
            {{ toPersianDigits(data?.items?.length ?? 0) }} مورد
          </UBadge>
        </div>
      </template>
      <div class="overflow-x-auto">
        <table class="w-full min-w-[720px] text-sm text-right">
          <thead class="border-b border-slate-200 dark:border-slate-800 text-slate-500 text-xs whitespace-nowrap">
            <tr>
              <th class="py-2.5 px-2">تاریخ، روز و ساعت</th>
              <th class="py-2.5 px-2">ارز</th>
              <th class="py-2.5 px-2">نوع</th>
              <th class="py-2.5 px-2">شخص / طرف حساب</th>
              <th class="py-2.5 px-2">بابت</th>
              <th class="py-2.5 px-2">مبلغ</th>
              <th class="py-2.5 px-2">توضیحات</th>
              <th v-if="isAdmin && !isEventLocked" class="py-2.5 px-2 no-print">حذف</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <tr v-if="pending">
              <td colspan="8" class="py-8 text-center text-slate-500">
                <UIcon name="i-lucide-loader-2" class="w-5 h-5 inline animate-spin ml-2" />
                در حال بارگذاری...
              </td>
            </tr>
            <tr v-else-if="!data?.items?.length">
              <td colspan="8" class="py-8 text-center text-slate-500">موردی یافت نشد</td>
            </tr>
            <tr v-for="tx in data?.items ?? []" :key="tx.id" class="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
              <td class="py-2.5 px-2 whitespace-nowrap text-xs">
                {{ getJalaliParts(tx.occurredAt).fullFa }}
              </td>
              <td class="py-2.5 px-2">
                <UBadge :color="CURRENCY_META[tx.currency].badgeColor" variant="subtle" size="xs">
                  {{ CURRENCY_META[tx.currency].label }}
                </UBadge>
              </td>
              <td class="py-2.5 px-2">
                <UBadge :color="tx.direction === 'in' ? 'success' : 'error'" variant="soft" size="xs">
                  {{ tx.direction === 'in' ? 'ورودی' : 'خروجی' }}
                </UBadge>
              </td>
              <td class="py-2.5 px-2 font-medium">{{ tx.personName }}</td>
              <td class="py-2.5 px-2 text-xs text-slate-600 dark:text-slate-400">
                {{ CATEGORY_LABELS[tx.category] || tx.category }}
              </td>
              <td class="py-2.5 px-2 font-bold tabular-nums" :class="tx.direction === 'in' ? 'text-emerald-600' : 'text-rose-600'">
                {{ tx.direction === 'in' ? '+' : '-' }}{{ formatMoney(tx.amount, tx.currency) }}
              </td>
              <td class="py-2.5 px-2 text-xs text-slate-500">{{ tx.description || '—' }}</td>
              <td v-if="isAdmin && !isEventLocked" class="py-2.5 px-2 no-print">
                <UButton
                  v-if="tx.invoiceId"
                  to="/invoice"
                  size="xs"
                  variant="soft"
                  color="neutral"
                  icon="i-lucide-file-spreadsheet"
                  :label="`فاکتور #${toPersianDigits(tx.invoiceId)}`"
                  title="مدیریت از صفحه فاکتورها"
                />
                <UButton
                  v-else-if="tx.openAccountId && (tx.category === 'loan_given' || tx.category === 'loan_received')"
                  to="/open-accounts"
                  size="xs"
                  variant="soft"
                  color="neutral"
                  icon="i-lucide-receipt-text"
                  label="پرونده قرض"
                  title="مدیریت از صفحه اقساط و قرض"
                />
                <UButton
                  v-else
                  icon="i-lucide-trash-2"
                  color="error"
                  variant="ghost"
                  size="xs"
                  @click="askDeleteTx(tx)"
                />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </UCard>

    <!-- Create Modal -->
    <UModal v-model:open="modalOpen" title="ثبت تراکنش ارزی جدید">
      <template #body>
        <form class="space-y-4" @submit.prevent="submitTx">
          <div class="grid grid-cols-2 gap-3">
            <UFormField label="ارز">
              <USelect
                v-model="form.currency"
                :items="[
                  { label: 'دلار (USD)', value: 'USD' },
                  { label: 'دینار (IQD)', value: 'IQD' },
                  { label: 'تومان (IRR)', value: 'IRR' }
                ]"
                value-key="value"
                label-key="label"
                class="w-full"
              />
            </UFormField>
            <UFormField label="نوع">
              <USelect
                v-model="form.direction"
                :items="[
                  { label: 'ورودی (دریافت / تبرع)', value: 'in' },
                  { label: 'خروجی (پرداخت / خرج)', value: 'out' }
                ]"
                value-key="value"
                label-key="label"
                class="w-full"
              />
            </UFormField>
          </div>

          <UFormField label="دسته‌بندی">
            <USelect
              v-model="form.category"
              :items="categoryOptions"
              value-key="value"
              label-key="label"
              class="w-full"
            />
          </UFormField>

          <UFormField label="نام شخص / متبرع / طرف حساب">
            <UInput v-model="form.personName" placeholder="مثلاً حاج احمد" class="w-full" required />
          </UFormField>

          <UFormField :label="`مبلغ (${CURRENCY_META[form.currency].unit})`">
            <MoneyInput v-model="form.amount" :currency="form.currency" placeholder="مثلاً 200" required />
          </UFormField>

          <UFormField label="تاریخ شمسی">
            <JalaliDatePicker v-model="form.jalaliDate" />
          </UFormField>

          <UFormField label="توضیحات">
            <UTextarea v-model="form.description" placeholder="شرح اختیاری..." class="w-full" />
          </UFormField>

          <div class="flex justify-end gap-2 pt-2">
            <UButton color="neutral" variant="ghost" label="انصراف" @click="modalOpen = false" />
            <UButton type="submit" color="primary" :loading="saving" label="ثبت تراکنش" />
          </div>
        </form>
      </template>
    </UModal>

    <!-- Currency Exchange Modal -->
    <UModal v-model:open="exchangeModalOpen" title="ثبت تبدیل ارز (صرافی)">
      <template #body>
        <form class="space-y-4" @submit.prevent="submitExchange">
          <div class="grid grid-cols-2 gap-3">
            <UFormField label="از ارز (خروجی از صندوق)">
              <USelect
                v-model="exchangeForm.fromCurrency"
                :items="[
                  { label: 'دلار (USD)', value: 'USD' },
                  { label: 'تومان (IRR)', value: 'IRR' },
                  { label: 'دینار (IQD)', value: 'IQD' }
                ]"
                value-key="value"
                label-key="label"
                class="w-full"
              />
            </UFormField>
            <UFormField :label="`مبلغ خروجی (${CURRENCY_META[exchangeForm.fromCurrency].unit})`">
              <MoneyInput v-model="exchangeForm.fromAmount" :currency="exchangeForm.fromCurrency" required />
            </UFormField>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <UFormField label="به ارز (ورودی به صندوق)">
              <USelect
                v-model="exchangeForm.toCurrency"
                :items="[
                  { label: 'دینار (IQD)', value: 'IQD' },
                  { label: 'دلار (USD)', value: 'USD' },
                  { label: 'تومان (IRR)', value: 'IRR' }
                ]"
                value-key="value"
                label-key="label"
                class="w-full"
              />
            </UFormField>
            <UFormField :label="`مبلغ دریافتی (${CURRENCY_META[exchangeForm.toCurrency].unit})`">
              <MoneyInput v-model="exchangeForm.toAmount" :currency="exchangeForm.toCurrency" required />
            </UFormField>
          </div>

          <UFormField label="نام صرافی / شخص">
            <UInput v-model="exchangeForm.exchangeOffice" placeholder="مثلاً صرافی نجف" class="w-full" />
          </UFormField>

          <UFormField label="تاریخ شمسی">
            <JalaliDatePicker v-model="exchangeForm.jalaliDate" />
          </UFormField>

          <UFormField label="توضیحات">
            <UTextarea v-model="exchangeForm.description" class="w-full" />
          </UFormField>

          <div class="flex justify-end gap-2 pt-2">
            <UButton color="neutral" variant="ghost" label="انصراف" @click="exchangeModalOpen = false" />
            <UButton type="submit" color="primary" :loading="saving" label="ثبت تبدیل ارز" />
          </div>
        </form>
      </template>
    </UModal>

    <!-- Confirm Delete Transaction Modal -->
    <UModal v-model:open="confirmDeleteOpen" title="تایید حذف تراکنش">
      <template #body>
        <div class="space-y-4 text-sm">
          <UAlert
            color="error"
            variant="subtle"
            icon="i-lucide-alert-triangle"
            title="آیا از حذف این تراکنش مطمئن هستید؟"
            :description="txToDelete ? `${txToDelete.personName} — مبلغ ${formatMoney(txToDelete.amount, txToDelete.currency)} از صندوق حذف خواهد شد.` : ''"
          />
          <div class="flex justify-end gap-2">
            <UButton color="neutral" variant="ghost" label="انصراف" @click="confirmDeleteOpen = false" />
            <UButton color="error" :loading="deleting" label="بله، حذف شود" @click="confirmDeleteTx" />
          </div>
        </div>
      </template>
    </UModal>
  </div>
</template>

<script setup lang="ts">
import { CURRENCY_META, CATEGORY_LABELS, formatMoney, getJalaliParts, toPersianDigits, type CurrencyCode } from '~~/shared/utils/format'

const route = useRoute()
const toast = useToast()
const { activeEventId, isAdmin, isEventLocked } = useAppContext()

const selectedCurrency = ref<'ALL' | CurrencyCode>(
  (['USD', 'IQD', 'IRR'].includes(String(route.query.currency)) ? String(route.query.currency) : 'ALL') as 'ALL' | CurrencyCode
)
const fromDate = ref('')
const toDate = ref('')
const directionFilter = ref<'all' | 'in' | 'out'>('all')
const search = ref('')

const currencyTabs = [
  { label: 'همه ارزها', value: 'ALL' as const },
  { label: 'دلار ($)', value: 'USD' as const },
  { label: 'دینار (IQD)', value: 'IQD' as const },
  { label: 'تومان', value: 'IRR' as const }
]

const visibleCurrencies = computed<CurrencyCode[]>(() =>
  selectedCurrency.value === 'ALL' ? ['USD', 'IQD', 'IRR'] : [selectedCurrency.value]
)

const { data, pending, refresh } = await useFetch('/api/transactions', {
  query: computed(() => ({
    eventId: activeEventId.value,
    currency: selectedCurrency.value === 'ALL' ? undefined : selectedCurrency.value,
    direction: directionFilter.value === 'all' ? undefined : directionFilter.value,
    fromDate: fromDate.value || undefined,
    toDate: toDate.value || undefined,
    search: search.value || undefined
  })),
  watch: [activeEventId, selectedCurrency, directionFilter, fromDate, toDate, search]
})

function clearFilters() {
  fromDate.value = ''
  toDate.value = ''
  directionFilter.value = 'all'
  search.value = ''
}

function setQuickRange(daysBack: number) {
  const now = Date.now()
  toDate.value = getJalaliParts(now).jalaliDate
  fromDate.value = getJalaliParts(now - daysBack * 86_400_000).jalaliDate
}

const modalOpen = ref(false)
const saving = ref(false)
const nowParts = getJalaliParts(Date.now())
const form = reactive({
  currency: 'USD' as CurrencyCode,
  direction: 'in' as 'in' | 'out',
  category: 'donation',
  personName: '',
  amount: 0,
  jalaliDate: nowParts.jalaliDate,
  timeStr: nowParts.timeStr,
  description: ''
})

const categoryOptions = computed(() =>
  form.direction === 'in'
    ? [
        { label: 'تبرع و کمک مردمی', value: 'donation' },
        { label: 'فروش وسایل / تجهیزات', value: 'equipment_sale' },
        { label: 'سایر ورودی‌ها', value: 'other' }
      ]
    : [
        { label: 'خرید و هزینه روزانه', value: 'daily_expense' },
        { label: 'خرید وسایل / تجهیزات', value: 'equipment_purchase' },
        { label: 'سایر هزینه‌ها', value: 'other' }
      ]
)

watch(() => form.direction, (dir) => {
  form.category = dir === 'in' ? 'donation' : 'daily_expense'
})

function openModal() {
  const parts = getJalaliParts(Date.now())
  form.currency = selectedCurrency.value === 'ALL' ? 'USD' : selectedCurrency.value
  form.jalaliDate = parts.jalaliDate
  form.timeStr = parts.timeStr
  form.personName = ''
  form.amount = 0
  form.description = ''
  modalOpen.value = true
}

async function submitTx() {
  saving.value = true
  try {
    await $fetch('/api/transactions', {
      method: 'POST',
      body: {
        eventId: activeEventId.value,
        ...form
      }
    })
    toast.add({ title: 'تراکنش با موفقیت ثبت شد', color: 'success' })
    modalOpen.value = false
    await refresh()
  } catch (err: unknown) {
    const e = err as { data?: { statusMessage?: string } }
    toast.add({ title: e?.data?.statusMessage || 'خطا در ثبت تراکنش', color: 'error' })
  } finally {
    saving.value = false
  }
}

const confirmDeleteOpen = ref(false)
const deleting = ref(false)
const txToDelete = ref<{ id: number; personName: string; amount: number; currency: CurrencyCode } | null>(null)

function askDeleteTx(tx: { id: number; personName: string; amount: number; currency: CurrencyCode }) {
  txToDelete.value = tx
  confirmDeleteOpen.value = true
}

async function confirmDeleteTx() {
  if (!txToDelete.value) return
  deleting.value = true
  try {
    await $fetch(`/api/transactions/${txToDelete.value.id}`, { method: 'DELETE' })
    toast.add({ title: 'تراکنش حذف شد', color: 'success' })
    confirmDeleteOpen.value = false
    await refresh()
  } catch (err: unknown) {
    const e = err as { data?: { statusMessage?: string } }
    toast.add({ title: e?.data?.statusMessage || 'خطا در حذف', color: 'error' })
  } finally {
    deleting.value = false
  }
}

function exportCsv() {
  const items = data.value?.items ?? []
  const headers = ['تاریخ و ساعت', 'ارز', 'نوع', 'شخص', 'دسته‌بندی', 'مبلغ', 'توضیحات']
  const rows = items.map((tx) => [
    getJalaliParts(tx.occurredAt).fullFa,
    CURRENCY_META[tx.currency].label,
    tx.direction === 'in' ? 'ورودی' : 'خروجی',
    tx.personName,
    CATEGORY_LABELS[tx.category] || tx.category,
    String(tx.amount),
    tx.description || ''
  ])
  const csv = '\uFEFF' + [headers, ...rows].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `mokeb-transactions.csv`
  a.click()
  URL.revokeObjectURL(url)
}

const exchangeModalOpen = ref(false)
const exchangeForm = reactive({
  fromCurrency: 'USD' as CurrencyCode,
  toCurrency: 'IQD' as CurrencyCode,
  fromAmount: 0,
  toAmount: 0,
  exchangeOffice: 'صرافی',
  jalaliDate: nowParts.jalaliDate,
  timeStr: nowParts.timeStr,
  description: ''
})

function openExchangeModal() {
  const parts = getJalaliParts(Date.now())
  exchangeForm.fromAmount = 0
  exchangeForm.toAmount = 0
  exchangeForm.exchangeOffice = 'صرافی'
  exchangeForm.jalaliDate = parts.jalaliDate
  exchangeForm.timeStr = parts.timeStr
  exchangeForm.description = ''
  exchangeModalOpen.value = true
}

async function submitExchange() {
  saving.value = true
  try {
    await $fetch('/api/transactions/exchange', {
      method: 'POST',
      body: { eventId: activeEventId.value, ...exchangeForm }
    })
    toast.add({ title: 'تبدیل ارز با موفقیت ثبت شد', color: 'success' })
    exchangeModalOpen.value = false
    await refresh()
  } catch (err: unknown) {
    const e = err as { data?: { statusMessage?: string } }
    toast.add({ title: e?.data?.statusMessage || 'خطا در تبدیل ارز', color: 'error' })
  } finally {
    saving.value = false
  }
}
</script>
