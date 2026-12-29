<template>
  <div class="space-y-5">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <div class="flex items-center gap-2">
          <h1 class="text-xl font-bold">اقساط، قرض، طلب و فاکتورهای نسیه</h1>
          <PageHelp hash="open-accounts" />
        </div>
        <p class="text-sm text-slate-500 mt-0.5">
          مدیریت خرید/فروش قسطی وسایل (یخچال، اجاق)، قرض بین موکب‌ها و فاکتورهای پرداخت‌نشده
        </p>
      </div>
      <div class="flex flex-wrap gap-2 no-print">
        <UButton
          v-if="!isEventLocked"
          icon="i-lucide-plus"
          color="primary"
          label="ثبت پرونده جدید"
          @click="openCreateModal"
        />
      </div>
    </div>

    <!-- View Mode Switcher -->
    <div class="flex flex-wrap gap-2 no-print">
      <UButton
        :color="viewMode === 'accounts' ? 'primary' : 'neutral'"
        :variant="viewMode === 'accounts' ? 'solid' : 'outline'"
        icon="i-lucide-receipt-text"
        label="پرونده‌های اقساط و قرض"
        @click="viewMode = 'accounts'"
      />
      <UButton
        :color="viewMode === 'vendors' ? 'primary' : 'neutral'"
        :variant="viewMode === 'vendors' ? 'solid' : 'outline'"
        icon="i-lucide-store"
        label="حساب مغازه‌دارها (جمع طلب هر فروشنده)"
        @click="viewMode = 'vendors'"
      />
    </div>

    <!-- Vendors Summary View (Like Donors!) -->
    <template v-if="viewMode === 'vendors'">
      <UCard>
        <template #header>
          <div class="flex items-center justify-between text-sm">
            <span class="font-bold">لیست مغازه‌دارها و فروشندگان طلبکار</span>
            <UBadge color="neutral" variant="subtle" size="xs">
              {{ toPersianDigits(vendorsData?.length ?? 0) }} فروشنده
            </UBadge>
          </div>
        </template>
        <div class="overflow-x-auto">
          <table class="w-full min-w-[680px] text-sm text-right">
            <thead class="border-b border-slate-200 dark:border-slate-800 text-slate-500 text-xs whitespace-nowrap">
              <tr>
                <th class="py-2.5 px-2">نام مغازه / فروشنده</th>
                <th class="py-2.5 px-2">شماره تماس</th>
                <th class="py-2.5 px-2">تعداد فاکتور</th>
                <th class="py-2.5 px-2">مانده بدهی (تومان)</th>
                <th class="py-2.5 px-2">مانده بدهی (دینار)</th>
                <th class="py-2.5 px-2">مانده بدهی (دلار)</th>
                <th class="py-2.5 px-2 no-print">فاکتورها</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
              <tr v-if="vendorsPending">
                <td colspan="7" class="py-8 text-center text-slate-500">
                  <UIcon name="i-lucide-loader-2" class="w-5 h-5 inline animate-spin ml-2" />
                  در حال بارگذاری...
                </td>
              </tr>
              <tr v-else-if="!vendorsData?.length">
                <td colspan="7" class="py-8 text-center text-slate-500">فروشنده‌ای ثبت نشده است</td>
              </tr>
              <tr v-for="v in vendorsData ?? []" :key="v.name" class="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                <td class="py-2.5 px-2 font-bold">{{ v.name }}</td>
                <td class="py-2.5 px-2 text-xs text-slate-500" dir="ltr">{{ v.phone || '—' }}</td>
                <td class="py-2.5 px-2 tabular-nums">
                  <UBadge color="neutral" variant="subtle" size="xs">{{ toPersianDigits(v.invoiceCount) }} فاکتور</UBadge>
                  <UBadge v-if="v.openCount > 0" color="warning" variant="soft" size="xs" class="mr-1">
                    {{ toPersianDigits(v.openCount) }} باز
                  </UBadge>
                </td>
                <td class="py-2.5 px-2 font-bold text-rose-600 tabular-nums">{{ formatMoney(v.totals.IRR.remaining, 'IRR') }}</td>
                <td class="py-2.5 px-2 font-bold text-rose-600 tabular-nums">{{ formatMoney(v.totals.IQD.remaining, 'IQD') }}</td>
                <td class="py-2.5 px-2 font-bold text-rose-600 tabular-nums">{{ formatMoney(v.totals.USD.remaining, 'USD') }}</td>
                <td class="py-2.5 px-2 no-print">
                  <UButton size="xs" variant="soft" color="neutral" label="لیست فاکتورها" @click="openVendorInvoices(v)" />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </UCard>
    </template>

    <template v-else>
    <!-- Filters -->
    <UCard class="no-print">
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <UFormField label="نمایش مراسم">
          <USelect
            v-model="eventScope"
            :items="[
              { label: 'همه مراسم‌ها (کل تاریخچه)', value: 'all' },
              { label: 'فقط مراسم فعال', value: 'current' }
            ]"
            value-key="value"
            label-key="label"
            class="w-full"
          />
        </UFormField>
        <UFormField label="نوع حساب">
          <USelect
            v-model="sideFilter"
            :items="[
              { label: 'همه (طلب و بدهی)', value: 'all' },
              { label: 'طلب ما از مردم', value: 'receivable' },
              { label: 'بدهی ما به دیگران', value: 'payable' }
            ]"
            value-key="value"
            label-key="label"
            class="w-full"
          />
        </UFormField>
        <UFormField label="وضعیت">
          <USelect
            v-model="statusFilter"
            :items="[
              { label: 'فقط باز (تسویه‌نشده)', value: 'open' },
              { label: 'تسویه‌شده', value: 'settled' },
              { label: 'همه', value: 'all' }
            ]"
            value-key="value"
            label-key="label"
            class="w-full"
          />
        </UFormField>
        <UFormField label="ارز">
          <USelect
            v-model="currencyFilter"
            :items="[
              { label: 'همه ارزها', value: 'all' },
              { label: 'دلار (USD)', value: 'USD' },
              { label: 'دینار (IQD)', value: 'IQD' },
              { label: 'تومان (IRR)', value: 'IRR' }
            ]"
            value-key="value"
            label-key="label"
            class="w-full"
          />
        </UFormField>
      </div>
    </UCard>

    <!-- Open Accounts List -->
    <div v-if="pending" class="text-center py-10 text-slate-500 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800">
      <UIcon name="i-lucide-loader-2" class="w-5 h-5 inline animate-spin ml-2" />
      در حال بارگذاری...
    </div>
    <div v-else-if="!data?.items?.length" class="text-center py-10 text-slate-500 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800">
      پرونده‌ای با این فیلتر یافت نشد.
    </div>

    <div v-else class="grid grid-cols-1 md:grid-cols-2 gap-4">
      <UCard
        v-for="item in data.items"
        :key="item.id"
        class="border-r-4"
        :class="item.side === 'receivable' ? 'border-r-emerald-500' : 'border-r-rose-500'"
      >
        <div class="flex items-start justify-between gap-2 mb-2">
          <div>
            <div class="flex items-center gap-2 flex-wrap">
              <h3 class="font-bold text-base">{{ item.title }}</h3>
              <UBadge :color="item.status === 'settled' ? 'success' : 'warning'" variant="subtle" size="xs">
                {{ item.status === 'settled' ? 'تسویه‌شده' : 'باز' }}
              </UBadge>
              <UBadge v-if="item.eventName" color="neutral" variant="outline" size="xs">
                {{ item.eventName }} ({{ item.eventYear }})
              </UBadge>
              <UBadge v-if="item.dueJalaliDate" color="warning" variant="subtle" size="xs" icon="i-lucide-calendar-clock">
                سررسید: {{ toPersianDigits(item.dueJalaliDate) }}
              </UBadge>
            </div>
            <div class="text-xs text-slate-500 mt-0.5">
              {{ OPEN_ACCOUNT_TYPE_LABELS[item.type] }} • طرف حساب: <strong class="text-slate-700 dark:text-slate-300">{{ item.counterpartyName }}</strong>
            </div>
            <div class="text-[11px] text-slate-400 mt-0.5">
              {{ getJalaliParts(item.occurredAt).fullFa }}
            </div>
          </div>
          <UBadge :color="CURRENCY_META[item.currency].badgeColor" variant="subtle">
            {{ CURRENCY_META[item.currency].label }}
          </UBadge>
        </div>

        <div class="grid grid-cols-3 gap-2 text-xs bg-slate-50 dark:bg-slate-800/60 p-2.5 rounded-lg my-3">
          <div>
            <span class="text-slate-500 block">مبلغ کل:</span>
            <span class="font-bold tabular-nums">{{ formatMoney(item.totalAmount) }}</span>
          </div>
          <div>
            <span class="text-slate-500 block">{{ item.side === 'receivable' ? 'دریافت‌شده:' : 'پرداخت‌شده:' }}</span>
            <span class="font-bold text-emerald-600 tabular-nums">{{ formatMoney(item.paidAmount) }}</span>
          </div>
          <div>
            <span class="text-slate-500 block">باقی‌مانده:</span>
            <span class="font-bold text-rose-600 tabular-nums">{{ formatMoney(item.totalAmount - item.paidAmount) }}</span>
          </div>
        </div>

        <!-- Payment Progress Bar -->
        <div class="mb-3">
          <div class="flex justify-between text-[11px] text-slate-500 mb-1">
            <span>پیشرفت تسویه</span>
            <span class="tabular-nums font-semibold">
              {{ toPersianDigits(Math.min(100, Math.round((item.paidAmount / Math.max(1, item.totalAmount)) * 100))) }}٪
            </span>
          </div>
          <div class="w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
            <div
              class="h-full rounded-full transition-all duration-300"
              :class="item.status === 'settled' ? 'bg-emerald-500' : 'bg-primary-500'"
              :style="{ width: `${Math.min(100, Math.round((item.paidAmount / Math.max(1, item.totalAmount)) * 100))}%` }"
            />
          </div>
        </div>

        <div class="flex items-center justify-between gap-2 no-print">
          <div class="flex gap-1.5">
            <UButton size="xs" variant="ghost" color="neutral" icon="i-lucide-history" label="تاریخچه" :loading="loadingDetailsId === item.id" @click="viewDetails(item.id)" />
            <UButton
              v-if="!isEventLocked"
              size="xs"
              variant="ghost"
              color="neutral"
              icon="i-lucide-pencil"
              label="ویرایش"
              @click="openEditModal(item)"
            />
            <UButton
              v-if="isAdmin && !isEventLocked"
              size="xs"
              variant="ghost"
              color="error"
              icon="i-lucide-trash-2"
              title="حذف پرونده"
              @click="askDeleteAccount(item)"
            />
          </div>
          <UButton
            v-if="item.status === 'open' && !isEventLocked"
            size="xs"
            :color="item.side === 'receivable' ? 'success' : 'primary'"
            icon="i-lucide-coins"
            :label="item.side === 'receivable' ? 'ثبت دریافت قسط' : 'ثبت پرداخت قسط'"
            @click="openPayModal(item)"
          />
        </div>
      </UCard>
    </div>
    </template>

    <!-- Create Open Account Modal -->
    <UModal v-model:open="createModalOpen" title="ثبت پرونده جدید (قسط / قرض / فاکتور نسیه)">
      <template #body>
        <form class="space-y-4" @submit.prevent="submitCreate">
          <UFormField label="نوع پرونده">
            <USelect
              v-model="createForm.type"
              :items="typeOptions"
              value-key="value"
              label-key="label"
              class="w-full"
            />
          </UFormField>

          <UFormField label="عنوان (مثلاً خرید یخچال، فروش ۲۰ اجاق، قرض به موکب همسایه)">
            <UInput v-model="createForm.title" class="w-full" required />
          </UFormField>

          <UFormField label="نام طرف حساب (فروشنده / خریدار / موکب / مغازه‌دار)">
            <UInput v-model="createForm.counterpartyName" class="w-full" required />
          </UFormField>

          <div class="grid grid-cols-2 gap-3">
            <UFormField label="ارز">
              <USelect
                v-model="createForm.currency"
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
            <UFormField :label="`مبلغ کل (${CURRENCY_META[createForm.currency].unit})`">
              <MoneyInput v-model="createForm.totalAmount" :currency="createForm.currency" required />
            </UFormField>
          </div>

          <UFormField
            v-if="createForm.type !== 'loan_given' && createForm.type !== 'loan_received'"
            label="مبلغ پیش‌پرداخت / پرداخت اولیه (در صورت وجود)"
          >
            <MoneyInput v-model="createForm.initialPaidAmount" :currency="createForm.currency" />
          </UFormField>

          <UFormField label="تاریخ شمسی">
            <JalaliDatePicker v-model="createForm.jalaliDate" />
          </UFormField>

          <UFormField label="تاریخ سررسید / یادآور (اختیاری)">
            <JalaliDatePicker v-model="createForm.dueJalaliDate" placeholder="انتخاب تاریخ سررسید..." clearable />
          </UFormField>

          <UFormField label="توضیحات">
            <UTextarea v-model="createForm.notes" class="w-full" />
          </UFormField>

          <div class="flex justify-end gap-2">
            <UButton color="neutral" variant="ghost" label="انصراف" @click="createModalOpen = false" />
            <UButton type="submit" color="primary" :loading="saving" label="ثبت پرونده" />
          </div>
        </form>
      </template>
    </UModal>

    <!-- Pay Installment Modal -->
    <UModal v-model:open="payModalOpen" :title="`ثبت قسط / تسویه: ${selectedAccount?.title || ''}`">
      <template #body>
        <form v-if="selectedAccount" class="space-y-4" @submit.prevent="submitPay">
          <div class="p-3 rounded-lg bg-slate-50 dark:bg-slate-800 text-sm flex justify-between">
            <span>مانده قابل تسویه:</span>
            <strong class="text-rose-600 tabular-nums">
              {{ formatMoney(selectedAccount.totalAmount - selectedAccount.paidAmount, selectedAccount.currency) }}
            </strong>
          </div>
          <UFormField :label="`مبلغ این قسط (${CURRENCY_META[selectedAccount.currency].unit})`">
            <MoneyInput
              v-model="payForm.amount"
              :currency="selectedAccount.currency"
              :max="selectedAccount.totalAmount - selectedAccount.paidAmount"
              required
            />
          </UFormField>
          <UFormField label="تاریخ شمسی">
            <JalaliDatePicker v-model="payForm.jalaliDate" />
          </UFormField>
          <UFormField label="توضیحات">
            <UTextarea v-model="payForm.description" class="w-full" />
          </UFormField>
          <div class="flex justify-end gap-2">
            <UButton color="neutral" variant="ghost" label="انصراف" @click="payModalOpen = false" />
            <UButton type="submit" color="primary" :loading="saving" label="ثبت پرداخت/دریافت" />
          </div>
        </form>
      </template>
    </UModal>

    <!-- Details / Payments History Modal -->
    <UModal v-model:open="detailsModalOpen" :title="`تاریخچه اقساط: ${detailsData?.account?.title || ''}`">
      <template #body>
        <div v-if="!detailsData?.payments?.length" class="text-center py-6 text-slate-500 text-sm">
          هنوز پرداختی ثبت نشده است.
        </div>
        <div v-else class="divide-y divide-slate-100 dark:divide-slate-800 max-h-96 overflow-y-auto">
          <div v-for="p in detailsData.payments" :key="p.id" class="py-2.5 flex justify-between items-center gap-2 text-sm">
            <div>
              <div class="text-xs text-slate-500">{{ getJalaliParts(p.occurredAt).fullFa }}</div>
              <div class="text-xs mt-0.5">{{ p.description }}</div>
            </div>
            <div class="flex items-center gap-2">
              <div class="font-bold tabular-nums" :class="p.direction === 'in' ? 'text-emerald-600' : 'text-rose-600'">
                {{ formatMoney(p.amount, p.currency) }}
              </div>
              <UButton
                size="xs"
                variant="ghost"
                color="neutral"
                icon="i-lucide-printer"
                title="چاپ رسید"
                @click="openPaymentReceipt(p)"
              />
            </div>
          </div>
        </div>
      </template>
    </UModal>

    <!-- Edit Open Account Modal -->
    <UModal v-model:open="editModalOpen" title="ویرایش پرونده">
      <template #body>
        <form class="space-y-4" @submit.prevent="saveEdit">
          <UFormField label="عنوان">
            <UInput v-model="editForm.title" class="w-full" required />
          </UFormField>
          <UFormField label="نام طرف حساب">
            <UInput v-model="editForm.counterpartyName" class="w-full" required />
          </UFormField>
          <UFormField label="مبلغ کل">
            <MoneyInput v-model="editForm.totalAmount" required />
          </UFormField>
          <UFormField label="تاریخ سررسید / یادآور (اختیاری)">
            <JalaliDatePicker v-model="editForm.dueJalaliDate" placeholder="انتخاب تاریخ سررسید..." clearable />
          </UFormField>
          <UFormField label="توضیحات">
            <UTextarea v-model="editForm.notes" class="w-full" />
          </UFormField>
          <div class="flex justify-end gap-2">
            <UButton color="neutral" variant="ghost" label="انصراف" @click="editModalOpen = false" />
            <UButton type="submit" color="primary" :loading="saving" label="ذخیره تغییرات" />
          </div>
        </form>
      </template>
    </UModal>

    <ReceiptModal v-model:open="receiptOpen" :receipt="receiptData" />

    <!-- Vendor Invoices Modal -->
    <UModal v-model:open="vendorModalOpen" :title="`فاکتورهای ${selectedVendor?.name || ''}`">
      <template #body>
        <div v-if="selectedVendor" class="space-y-3 max-h-96 overflow-y-auto">
          <div v-for="acc in selectedVendor.accounts" :key="acc.id" class="p-3 rounded-lg border border-slate-200 dark:border-slate-800 text-xs space-y-1">
            <div class="flex justify-between items-center">
              <strong class="text-sm">{{ acc.title }}</strong>
              <UBadge :color="acc.status === 'settled' ? 'success' : 'warning'" variant="subtle" size="xs">
                {{ acc.status === 'settled' ? 'تسویه‌شده' : 'باز' }}
              </UBadge>
            </div>
            <div class="text-slate-500">{{ getJalaliParts(acc.occurredAt).fullFa }}</div>
            <div class="flex justify-between pt-1">
              <span>کل: {{ formatMoney(acc.totalAmount, acc.currency) }}</span>
              <span class="font-bold text-rose-600">مانده: {{ formatMoney(acc.totalAmount - acc.paidAmount, acc.currency) }}</span>
            </div>
          </div>
        </div>
      </template>
    </UModal>
    <!-- Confirm Delete Open Account Modal -->
    <UModal v-model:open="confirmDeleteOpen" title="تایید حذف پرونده">
      <template #body>
        <div class="space-y-4 text-sm">
          <UAlert
            color="error"
            variant="subtle"
            icon="i-lucide-alert-triangle"
            :title="`آیا از حذف «${accountToDelete?.title}» مطمئن هستید؟`"
            description="با حذف این پرونده، تمام پرداخت‌ها و اقساط ثبت‌شده برای آن نیز از صندوق ارزی پاک می‌شوند. (اگر مربوط به فاکتور باشد باید از صفحه فاکتورها حذف شود.)"
          />
          <div class="flex justify-end gap-2">
            <UButton color="neutral" variant="ghost" label="انصراف" @click="confirmDeleteOpen = false" />
            <UButton color="error" :loading="deleting" label="بله، حذف شود" @click="confirmDeleteAccount" />
          </div>
        </div>
      </template>
    </UModal>
  </div>
</template>

<script setup lang="ts">
import { CURRENCY_META, OPEN_ACCOUNT_TYPE_LABELS, formatMoney, getJalaliParts, toPersianDigits, type CurrencyCode } from '~~/shared/utils/format'
import type { ReceiptData } from '~/components/ReceiptModal.vue'

const route = useRoute()
const toast = useToast()
const { activeEventId, isAdmin, isEventLocked } = useAppContext()

const viewMode = ref<'accounts' | 'vendors'>('accounts')
const eventScope = ref<'all' | 'current'>('all')
const sideFilter = ref<'all' | 'receivable' | 'payable'>(
  (['receivable', 'payable'].includes(String(route.query.side)) ? String(route.query.side) : 'all') as 'all' | 'receivable' | 'payable'
)
const statusFilter = ref<'open' | 'settled' | 'all'>('open')
const currencyFilter = ref<'all' | CurrencyCode>('all')

const { data, pending, refresh } = await useFetch('/api/open-accounts', {
  query: computed(() => ({
    eventId: eventScope.value === 'all' ? 'all' : activeEventId.value,
    side: sideFilter.value === 'all' ? undefined : sideFilter.value,
    status: statusFilter.value === 'all' ? undefined : statusFilter.value,
    currency: currencyFilter.value === 'all' ? undefined : currencyFilter.value
  })),
  watch: [eventScope, activeEventId, sideFilter, statusFilter, currencyFilter]
})

const { data: vendorsData, pending: vendorsPending, refresh: refreshVendors } = await useFetch('/api/vendors', {
  query: computed(() => ({
    eventId: eventScope.value === 'all' ? 'all' : activeEventId.value
  })),
  watch: [eventScope, activeEventId]
})

const vendorModalOpen = ref(false)
const selectedVendor = ref<{ name: string; accounts: Array<{ id: number; title: string; status: string; occurredAt: number; totalAmount: number; paidAmount: number; currency: CurrencyCode }> } | null>(null)
function openVendorInvoices(v: NonNullable<typeof selectedVendor.value>) {
  selectedVendor.value = v
  vendorModalOpen.value = true
}

const typeOptions = [
  { label: 'خرید قسطی وسایل (مثلاً یخچال - بدهی ما)', value: 'equipment_payable' },
  { label: 'فروش قسطی وسایل (مثلاً اجاق - طلب ما)', value: 'equipment_receivable' },
  { label: 'فاکتور خرید روزانه پرداخت‌نشده / علی‌الحساب', value: 'unpaid_invoice' },
  { label: 'قرض دادن به موکب/شخص دیگر (طلب ما)', value: 'loan_given' },
  { label: 'قرض گرفتن / علی‌الحساب گرفتن (بدهی ما)', value: 'loan_received' }
]

const saving = ref(false)
const createModalOpen = ref(false)
const nowParts = getJalaliParts(Date.now())
const createForm = reactive({
  type: 'equipment_payable',
  title: '',
  counterpartyName: '',
  currency: 'IRR' as CurrencyCode,
  totalAmount: 0,
  initialPaidAmount: 0,
  jalaliDate: nowParts.jalaliDate,
  timeStr: nowParts.timeStr,
  dueJalaliDate: '',
  notes: ''
})

function openCreateModal() {
  const p = getJalaliParts(Date.now())
  createForm.title = ''
  createForm.counterpartyName = ''
  createForm.totalAmount = 0
  createForm.initialPaidAmount = 0
  createForm.jalaliDate = p.jalaliDate
  createForm.timeStr = p.timeStr
  createForm.dueJalaliDate = ''
  createForm.notes = ''
  createModalOpen.value = true
}

async function submitCreate() {
  saving.value = true
  try {
    await $fetch('/api/open-accounts', {
      method: 'POST',
      body: { eventId: activeEventId.value, ...createForm }
    })
    toast.add({ title: 'پرونده با موفقیت ثبت شد', color: 'success' })
    createModalOpen.value = false
    await refresh()
  } catch (err: unknown) {
    const e = err as { data?: { statusMessage?: string } }
    toast.add({ title: e?.data?.statusMessage || 'خطا', color: 'error' })
  } finally {
    saving.value = false
  }
}

const payModalOpen = ref(false)
const selectedAccount = ref<{ id: number; title: string; currency: CurrencyCode; totalAmount: number; paidAmount: number; side: 'receivable' | 'payable' } | null>(null)
const payForm = reactive({ amount: 0, jalaliDate: nowParts.jalaliDate, timeStr: nowParts.timeStr, description: '' })

function openPayModal(item: NonNullable<typeof selectedAccount.value>) {
  const p = getJalaliParts(Date.now())
  selectedAccount.value = item
  payForm.amount = item.totalAmount - item.paidAmount
  payForm.jalaliDate = p.jalaliDate
  payForm.timeStr = p.timeStr
  payForm.description = ''
  payModalOpen.value = true
}

async function submitPay() {
  if (!selectedAccount.value) return
  saving.value = true
  try {
    await $fetch(`/api/open-accounts/${selectedAccount.value.id}/pay`, {
      method: 'POST',
      body: { eventId: activeEventId.value, ...payForm }
    })
    toast.add({ title: 'قسط با موفقیت ثبت شد', color: 'success' })
    payModalOpen.value = false
    await refresh()
  } catch (err: unknown) {
    const e = err as { data?: { statusMessage?: string } }
    toast.add({ title: e?.data?.statusMessage || 'خطا', color: 'error' })
  } finally {
    saving.value = false
  }
}

const detailsModalOpen = ref(false)
const detailsData = ref<{ account: { title: string; counterpartyName?: string }; payments: Array<{ id: number; occurredAt: number; amount: number; currency: CurrencyCode; direction: string; description: string }> } | null>(null)

const loadingDetailsId = ref<number | null>(null)
async function viewDetails(id: number) {
  loadingDetailsId.value = id
  try {
    detailsData.value = await $fetch(`/api/open-accounts/${id}`)
    detailsModalOpen.value = true
  } finally {
    loadingDetailsId.value = null
  }
}

const editModalOpen = ref(false)
const editForm = reactive({
  id: 0,
  title: '',
  counterpartyName: '',
  totalAmount: 0,
  dueJalaliDate: '',
  notes: ''
})

function openEditModal(item: { id: number; title: string; counterpartyName: string; totalAmount: number; dueJalaliDate?: string | null; notes?: string | null }) {
  editForm.id = item.id
  editForm.title = item.title
  editForm.counterpartyName = item.counterpartyName
  editForm.totalAmount = item.totalAmount
  editForm.dueJalaliDate = item.dueJalaliDate || ''
  editForm.notes = item.notes || ''
  editModalOpen.value = true
}

async function saveEdit() {
  saving.value = true
  try {
    await $fetch(`/api/open-accounts/${editForm.id}`, {
      method: 'PATCH',
      body: {
        title: editForm.title,
        counterpartyName: editForm.counterpartyName,
        totalAmount: editForm.totalAmount,
        dueJalaliDate: editForm.dueJalaliDate || null,
        notes: editForm.notes
      }
    })
    toast.add({ title: 'پرونده ویرایش شد', color: 'success' })
    editModalOpen.value = false
    await refresh()
  } catch (err: unknown) {
    const e = err as { data?: { statusMessage?: string } }
    toast.add({ title: e?.data?.statusMessage || 'خطا در ویرایش', color: 'error' })
  } finally {
    saving.value = false
  }
}

const confirmDeleteOpen = ref(false)
const deleting = ref(false)
const accountToDelete = ref<{ id: number; title: string } | null>(null)

function askDeleteAccount(item: { id: number; title: string }) {
  accountToDelete.value = item
  confirmDeleteOpen.value = true
}

async function confirmDeleteAccount() {
  if (!accountToDelete.value) return
  deleting.value = true
  try {
    await $fetch(`/api/open-accounts/${accountToDelete.value.id}`, { method: 'DELETE' })
    toast.add({ title: 'پرونده با موفقیت حذف شد', color: 'success' })
    confirmDeleteOpen.value = false
    await Promise.all([refresh(), refreshVendors()])
  } catch (err: unknown) {
    const e = err as { data?: { statusMessage?: string } }
    toast.add({ title: e?.data?.statusMessage || 'خطا در حذف پرونده', color: 'error' })
  } finally {
    deleting.value = false
  }
}
const receiptOpen = ref(false)
const receiptData = ref<ReceiptData | null>(null)

function openPaymentReceipt(p: { amount: number; currency: CurrencyCode; occurredAt: number; direction: string; description: string }) {
  receiptData.value = {
    title: p.direction === 'in' ? 'رسید دریافت قسط/طلب' : 'رسید پرداخت قسط/بدهی',
    personName: detailsData.value?.account?.counterpartyName || '',
    amount: p.amount,
    currency: p.currency,
    occurredAt: p.occurredAt,
    description: `${detailsData.value?.account?.title || ''} — ${p.description}`
  }
  receiptOpen.value = true
}
</script>
