<template>
  <div class="space-y-6">
    <!-- Top Banner -->
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-xl font-bold">داشبورد {{ activeEvent?.name || 'موکب' }}</h1>
        <p class="text-sm text-slate-500 mt-0.5">خلاصه موجودی سه‌ارزی، طلب و بدهی‌ها و موجودی انبار</p>
      </div>
      <div class="flex flex-wrap gap-2 no-print">
        <PageHelp hash="events" />
        <UButton
          to="/currencies"
          icon="i-lucide-plus-circle"
          color="primary"
          label="ثبت دریافت / خرج ارزی"
        />
        <UButton
          to="/inventory"
          icon="i-lucide-shopping-basket"
          color="neutral"
          variant="outline"
          label="خرید روزانه / انبار"
        />
      </div>
    </div>

    <!-- Backup Reminder Alert (Admin Only) -->
    <UAlert
      v-if="showBackupReminder"
      color="info"
      variant="subtle"
      icon="i-lucide-database-backup"
      title="یادآور پشتیبان‌گیری (Backup)"
      description="بیش از ۷ روز از آخرین بکاپ‌گیری گذشته یا هنوز بکاپی نگرفته‌اید. برای اطمینان از حفظ اطلاعات، یک نسخه پشتیبان JSON دانلود کنید."
      class="no-print"
    >
      <template #actions>
        <UButton size="xs" color="info" variant="solid" label="دانلود بکاپ الان" @click="downloadBackupNow" />
        <UButton size="xs" color="neutral" variant="ghost" label="بعداً" @click="dismissBackupReminder" />
      </template>
    </UAlert>

    <!-- Quick Actions Strip -->
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 no-print">
      <NuxtLink
        to="/donors"
        class="group flex items-center gap-3 p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-primary-400 transition-all shadow-xs"
      >
        <div class="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
          <UIcon name="i-lucide-heart-handshake" class="w-5 h-5" />
        </div>
        <div class="min-w-0">
          <div class="font-bold text-sm truncate">ثبت تبرع جدید</div>
          <div class="text-[11px] text-slate-500 truncate">کمک‌های مردمی</div>
        </div>
      </NuxtLink>

      <NuxtLink
        to="/currencies"
        class="group flex items-center gap-3 p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-primary-400 transition-all shadow-xs"
      >
        <div class="w-10 h-10 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-sky-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
          <UIcon name="i-lucide-wallet" class="w-5 h-5" />
        </div>
        <div class="min-w-0">
          <div class="font-bold text-sm truncate">دخل و خرج ارزی</div>
          <div class="text-[11px] text-slate-500 truncate">دلار، دینار، تومان و صرافی</div>
        </div>
      </NuxtLink>

      <NuxtLink
        to="/open-accounts"
        class="group flex items-center gap-3 p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-primary-400 transition-all shadow-xs"
      >
        <div class="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
          <UIcon name="i-lucide-receipt-text" class="w-5 h-5" />
        </div>
        <div class="min-w-0">
          <div class="font-bold text-sm truncate">اقساط، قرض و نسیه</div>
          <div class="text-[11px] text-slate-500 truncate">طلب و بدهی‌های باز</div>
        </div>
      </NuxtLink>

      <NuxtLink
        to="/invoice"
        class="group flex items-center gap-3 p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-primary-400 transition-all shadow-xs"
      >
        <div class="w-10 h-10 rounded-xl bg-purple-50 dark:bg-purple-950/60 text-purple-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
          <UIcon name="i-lucide-file-spreadsheet" class="w-5 h-5" />
        </div>
        <div class="min-w-0">
          <div class="font-bold text-sm truncate">فاکتور خرید و خرج روزانه</div>
          <div class="text-[11px] text-slate-500 truncate">ثبت جدول فاکتور نقدی یا نسیه</div>
        </div>
      </NuxtLink>
    </div>

    <!-- Due Date Alerts -->
    <UAlert
      v-if="data?.dueAlerts?.length"
      color="warning"
      variant="subtle"
      icon="i-lucide-bell-ring"
      :title="`یادآور سررسید (${toPersianDigits(data.dueAlerts.length)} پرونده موعدرسیده)`"
    >
      <template #description>
        <div class="space-y-1 mt-1 text-xs">
          <div v-for="alert in data.dueAlerts" :key="alert.id" class="flex flex-wrap items-center justify-between gap-2">
            <span>
              <strong>{{ alert.title }}</strong> ({{ alert.counterpartyName }}) — سررسید: {{ toPersianDigits(alert.dueJalaliDate) }}
            </span>
            <span class="font-bold tabular-nums">
              {{ alert.side === 'receivable' ? 'طلب:' : 'بدهی:' }} {{ formatMoney(alert.remaining, alert.currency) }}
            </span>
          </div>
          <div class="pt-1">
            <UButton to="/open-accounts" size="xs" variant="link" color="warning" label="مشاهده و تسویه در اقساط و قرض‌ها" />
          </div>
        </div>
      </template>
    </UAlert>

    <!-- 3 Currency Cards (Isolated Ledgers) -->
    <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
      <UCard
        v-for="cur in (['USD', 'IQD', 'IRR'] as const)"
        :key="cur"
        class="border-t-4"
        :class="cur === 'USD' ? 'border-t-sky-500' : cur === 'IQD' ? 'border-t-amber-500' : 'border-t-emerald-500'"
      >
        <div class="flex items-center justify-between mb-3">
          <span class="font-bold text-base">حساب {{ CURRENCY_META[cur].label }}</span>
          <UBadge :color="CURRENCY_META[cur].badgeColor" variant="subtle">{{ cur }}</UBadge>
        </div>
        <div class="text-2xl font-extrabold tabular-nums mb-3">
          {{ formatMoney(data?.balances?.[cur]?.balance ?? 0, cur) }}
        </div>
        <div class="grid grid-cols-2 gap-2 text-xs pt-3 border-t border-slate-100 dark:border-slate-800">
          <div>
            <span class="text-slate-500 block">کل ورودی:</span>
            <span class="font-semibold text-emerald-600 tabular-nums">
              +{{ formatMoney(data?.balances?.[cur]?.in ?? 0) }}
            </span>
          </div>
          <div>
            <span class="text-slate-500 block">کل خروجی:</span>
            <span class="font-semibold text-rose-600 tabular-nums">
              -{{ formatMoney(data?.balances?.[cur]?.out ?? 0) }}
            </span>
          </div>
        </div>
        <div class="mt-3 pt-2 border-t border-slate-100 dark:border-slate-800 no-print">
          <UButton
            :to="`/currencies?currency=${cur}`"
            variant="ghost"
            size="xs"
            color="neutral"
            icon="i-lucide-arrow-left"
            label="مشاهده ریز حساب"
          />
        </div>
      </UCard>
    </div>

    <!-- Open Accounts Summary (Receivables & Payables) -->
    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
      <UCard>
        <div class="flex items-center justify-between mb-3">
          <div class="flex items-center gap-2">
            <UIcon name="i-lucide-arrow-down-left" class="w-5 h-5 text-emerald-600" />
            <h2 class="font-bold">طلب ما از مردم و موکب‌ها</h2>
          </div>
          <UBadge color="success" variant="subtle">
            {{ toPersianDigits(data?.openSummary?.receivableCount ?? 0) }} پرونده باز
          </UBadge>
        </div>
        <div class="space-y-1.5 text-sm">
          <div class="flex justify-between">
            <span class="text-slate-500">دلار:</span>
            <span class="font-semibold tabular-nums">{{ formatMoney(data?.openSummary?.receivable?.USD ?? 0, 'USD') }}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-slate-500">دینار:</span>
            <span class="font-semibold tabular-nums">{{ formatMoney(data?.openSummary?.receivable?.IQD ?? 0, 'IQD') }}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-slate-500">تومان:</span>
            <span class="font-semibold tabular-nums">{{ formatMoney(data?.openSummary?.receivable?.IRR ?? 0, 'IRR') }}</span>
          </div>
        </div>
        <div class="mt-3 no-print">
          <UButton to="/open-accounts?side=receivable" size="xs" variant="soft" color="success" label="مدیریت طلب‌ها و قرض‌های داده‌شده" />
        </div>
      </UCard>

      <UCard>
        <div class="flex items-center justify-between mb-3">
          <div class="flex items-center gap-2">
            <UIcon name="i-lucide-arrow-up-right" class="w-5 h-5 text-rose-600" />
            <h2 class="font-bold">بدهی ما (اقساط، فاکتور نسیه و قرض)</h2>
          </div>
          <UBadge color="error" variant="subtle">
            {{ toPersianDigits(data?.openSummary?.payableCount ?? 0) }} پرونده باز
          </UBadge>
        </div>
        <div class="space-y-1.5 text-sm">
          <div class="flex justify-between">
            <span class="text-slate-500">دلار:</span>
            <span class="font-semibold tabular-nums">{{ formatMoney(data?.openSummary?.payable?.USD ?? 0, 'USD') }}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-slate-500">دینار:</span>
            <span class="font-semibold tabular-nums">{{ formatMoney(data?.openSummary?.payable?.IQD ?? 0, 'IQD') }}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-slate-500">تومان:</span>
            <span class="font-semibold tabular-nums">{{ formatMoney(data?.openSummary?.payable?.IRR ?? 0, 'IRR') }}</span>
          </div>
        </div>
        <div class="mt-3 no-print">
          <UButton to="/open-accounts?side=payable" size="xs" variant="soft" color="error" label="مدیریت اقساط و فاکتورهای پرداخت‌نشده" />
        </div>
      </UCard>
    </div>

    <!-- Bottom Grid: Recent Transactions + Warehouse Stock -->
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <UCard class="lg:col-span-2">
        <template #header>
          <div class="flex items-center justify-between">
            <h2 class="font-bold">آخرین تراکنش‌های ثبت‌شده</h2>
            <UButton to="/currencies" variant="link" size="xs" label="مشاهده همه" class="no-print" />
          </div>
        </template>
        <div v-if="!data?.recentTransactions?.length" class="text-center py-8 text-sm text-slate-500">
          هنوز تراکنشی در این مراسم ثبت نشده است.
        </div>
        <div v-else class="divide-y divide-slate-100 dark:divide-slate-800">
          <div
            v-for="tx in data.recentTransactions"
            :key="tx.id"
            class="py-2.5 flex items-center justify-between gap-3 text-sm"
          >
            <div class="min-w-0">
              <div class="font-medium truncate">
                {{ tx.personName }}
                <span class="text-xs text-slate-500">({{ CATEGORY_LABELS[tx.category] || tx.category }})</span>
              </div>
              <div class="text-xs text-slate-500">
                {{ getJalaliParts(tx.occurredAt).fullFa }}
                <span v-if="tx.description"> • {{ tx.description }}</span>
              </div>
            </div>
            <div class="shrink-0 font-bold tabular-nums" :class="tx.direction === 'in' ? 'text-emerald-600' : 'text-rose-600'">
              {{ tx.direction === 'in' ? '+' : '-' }}{{ formatMoney(tx.amount, tx.currency) }}
            </div>
          </div>
        </div>
      </UCard>

      <UCard>
        <template #header>
          <div class="flex items-center justify-between">
            <h2 class="font-bold">موجودی فعلی انبار</h2>
            <UButton to="/inventory" variant="link" size="xs" label="مدیریت انبار" class="no-print" />
          </div>
        </template>
        <div class="space-y-2">
          <div
            v-for="item in data?.stockRows ?? []"
            :key="item.id"
            class="flex items-center justify-between text-sm py-1.5 border-b border-slate-100 dark:border-slate-800 last:border-0"
          >
            <span>{{ item.name }}</span>
            <UBadge :color="item.remaining > 0 ? 'success' : 'neutral'" variant="subtle" class="tabular-nums">
              {{ formatNumber(item.remaining) }} {{ item.unit }}
            </UBadge>
          </div>
        </div>
      </UCard>
    </div>
  </div>
</template>

<script setup lang="ts">
import { CURRENCY_META, CATEGORY_LABELS, formatMoney, formatNumber, getJalaliParts, toPersianDigits } from '~~/shared/utils/format'

const { activeEvent, activeEventId, isAdmin } = useAppContext()

const showBackupReminder = ref(false)

onMounted(() => {
  if (!isAdmin.value) return
  const last = Number(localStorage.getItem('mokeb_last_backup_at') || 0)
  const sevenDaysMs = 7 * 86_400_000
  if (!last || Date.now() - last > sevenDaysMs) {
    showBackupReminder.value = true
  }
})

function downloadBackupNow() {
  localStorage.setItem('mokeb_last_backup_at', String(Date.now()))
  showBackupReminder.value = false
  window.location.href = '/api/backup/export'
}

function dismissBackupReminder() {
  showBackupReminder.value = false
}

const { data, refresh } = await useFetch('/api/dashboard', {
  query: computed(() => ({ eventId: activeEventId.value })),
  watch: [activeEventId]
})

onActivated(() => refresh())
</script>
