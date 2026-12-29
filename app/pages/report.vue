<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-3 no-print">
      <div>
        <div class="flex items-center gap-2">
          <h1 class="text-xl font-bold">گزارش جامع پایان مراسم</h1>
          <PageHelp hash="report" />
        </div>
        <p class="text-sm text-slate-500 mt-0.5">خلاصه کامل دخل و خرج، تبرعات، طلب و بدهی‌ها و موجودی انبار آماده چاپ</p>
      </div>
      <div class="flex gap-2">
        <UButton icon="i-lucide-printer" color="primary" label="چاپ گزارش کامل" @click="printReport" />
      </div>
    </div>

    <!-- Official Report Header -->
    <UCard>
      <div class="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4 mb-4">
        <div class="flex items-center gap-3">
          <img v-if="settings?.logoDataUrl" :src="settings.logoDataUrl" class="w-14 h-14 rounded-xl object-cover border border-slate-200">
          <div>
            <h2 class="text-lg font-extrabold">{{ settings?.mokebName || 'موکب' }}</h2>
            <p class="text-sm text-slate-500">
              گزارش مالی و انبارداری مراسم: <strong>{{ data?.event?.name }} (سال {{ data?.event?.year }})</strong>
            </p>
          </div>
        </div>
        <div class="text-xs text-slate-500">
          تاریخ تهیه گزارش: {{ todayFa }}
        </div>
      </div>

      <!-- 3-Currency Summary -->
      <h3 class="font-bold text-sm mb-3">۱. خلاصه صندوق‌های ارزی</h3>
      <div class="grid grid-cols-1 md:grid-cols-3 gap-3 mb-6">
        <div
          v-for="cur in (['USD', 'IQD', 'IRR'] as const)"
          :key="cur"
          class="p-3 rounded-xl border border-slate-200 dark:border-slate-800"
        >
          <div class="font-bold text-sm mb-1">حساب {{ CURRENCY_META[cur].label }}</div>
          <div class="text-xs flex justify-between text-emerald-600">
            <span>کل ورودی:</span>
            <span class="tabular-nums">+{{ formatMoney(data?.balances?.[cur]?.in ?? 0) }}</span>
          </div>
          <div class="text-xs flex justify-between text-rose-600 mt-0.5">
            <span>کل خروجی:</span>
            <span class="tabular-nums">-{{ formatMoney(data?.balances?.[cur]?.out ?? 0) }}</span>
          </div>
          <div class="text-sm font-extrabold flex justify-between mt-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <span>مانده نهایی:</span>
            <span class="tabular-nums">{{ formatMoney(data?.balances?.[cur]?.balance ?? 0, cur) }}</span>
          </div>
        </div>
      </div>

      <!-- Donors Summary -->
      <h3 class="font-bold text-sm mb-3">۲. لیست متبرعین و جمع کمک‌ها ({{ toPersianDigits(data?.donors?.length ?? 0) }} نفر)</h3>
      <div class="overflow-x-auto mb-6">
        <table class="w-full text-xs text-right border border-slate-200 dark:border-slate-800">
          <thead class="bg-slate-50 dark:bg-slate-800/60">
            <tr>
              <th class="p-2 border-b">نام متبرع</th>
              <th class="p-2 border-b">دفعات</th>
              <th class="p-2 border-b">دلار</th>
              <th class="p-2 border-b">دینار</th>
              <th class="p-2 border-b">تومان</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="!data?.donors?.length">
              <td colspan="5" class="p-4 text-center text-slate-400">تبرعی ثبت نشده است</td>
            </tr>
            <tr v-for="d in data?.donors ?? []" :key="d.id" class="border-b border-slate-100 dark:border-slate-800">
              <td class="p-2 font-semibold">{{ d.name }}</td>
              <td class="p-2 tabular-nums">{{ toPersianDigits(d.count) }}</td>
              <td class="p-2 tabular-nums">{{ formatMoney(d.USD, 'USD') }}</td>
              <td class="p-2 tabular-nums">{{ formatMoney(d.IQD, 'IQD') }}</td>
              <td class="p-2 tabular-nums">{{ formatMoney(d.IRR, 'IRR') }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Open Accounts -->
      <h3 class="font-bold text-sm mb-3">۳. وضعیت اقساط، قرض‌ها و فاکتورهای این مراسم</h3>
      <div class="overflow-x-auto mb-6">
        <table class="w-full text-xs text-right border border-slate-200 dark:border-slate-800">
          <thead class="bg-slate-50 dark:bg-slate-800/60">
            <tr>
              <th class="p-2 border-b">عنوان</th>
              <th class="p-2 border-b">طرف حساب</th>
              <th class="p-2 border-b">نوع</th>
              <th class="p-2 border-b">مبلغ کل</th>
              <th class="p-2 border-b">پرداخت/دریافت‌شده</th>
              <th class="p-2 border-b">باقی‌مانده</th>
              <th class="p-2 border-b">وضعیت</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="!data?.openAccounts?.length">
              <td colspan="7" class="p-4 text-center text-slate-400">پرونده‌ای ثبت نشده است</td>
            </tr>
            <tr v-for="oa in data?.openAccounts ?? []" :key="oa.id" class="border-b border-slate-100 dark:border-slate-800">
              <td class="p-2 font-semibold">{{ oa.title }}</td>
              <td class="p-2">{{ oa.counterpartyName }}</td>
              <td class="p-2">{{ oa.side === 'receivable' ? 'طلب ما' : 'بدهی ما' }}</td>
              <td class="p-2 tabular-nums">{{ formatMoney(oa.totalAmount, oa.currency) }}</td>
              <td class="p-2 tabular-nums">{{ formatMoney(oa.paidAmount, oa.currency) }}</td>
              <td class="p-2 tabular-nums font-bold">{{ formatMoney(oa.totalAmount - oa.paidAmount, oa.currency) }}</td>
              <td class="p-2">{{ oa.status === 'settled' ? 'تسویه‌شده' : 'باز' }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Inventory Summary -->
      <h3 class="font-bold text-sm mb-3">۴. موجودی و مصرف انبار</h3>
      <div class="overflow-x-auto">
        <table class="w-full text-xs text-right border border-slate-200 dark:border-slate-800">
          <thead class="bg-slate-50 dark:bg-slate-800/60">
            <tr>
              <th class="p-2 border-b">نام کالا</th>
              <th class="p-2 border-b">واحد</th>
              <th class="p-2 border-b">ورود کل</th>
              <th class="p-2 border-b">مصرف کل</th>
              <th class="p-2 border-b">باقی‌مانده برای سال بعد</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in data?.stockRows ?? []" :key="item.id" class="border-b border-slate-100 dark:border-slate-800">
              <td class="p-2 font-semibold">{{ item.name }}</td>
              <td class="p-2">{{ item.unit }}</td>
              <td class="p-2 tabular-nums">{{ formatNumber(item.totalIn) }}</td>
              <td class="p-2 tabular-nums">{{ formatNumber(item.totalOut) }}</td>
              <td class="p-2 tabular-nums font-bold">{{ formatNumber(item.remaining) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </UCard>
  </div>
</template>

<script setup lang="ts">
import { CURRENCY_META, formatMoney, formatNumber, getJalaliParts, toPersianDigits } from '~~/shared/utils/format'

const { settings, activeEventId } = useAppContext()
const todayFa = computed(() => getJalaliParts(Date.now()).fullFa)

const { data } = await useFetch('/api/report', {
  query: computed(() => ({ eventId: activeEventId.value })),
  watch: [activeEventId]
})

function printReport() {
  if (typeof window !== 'undefined') window.print()
}
</script>
