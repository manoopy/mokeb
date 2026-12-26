<template>
  <UModal :open="open" title="رسید رسمی موکب" @update:open="emit('update:open', $event)">
    <template #body>
      <div v-if="receipt" id="printable-receipt" class="space-y-4 p-4 border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl">
        <div class="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
          <div class="flex items-center gap-2.5">
            <img v-if="settings?.logoDataUrl" :src="settings.logoDataUrl" class="w-10 h-10 rounded-lg object-cover">
            <div>
              <div class="font-bold text-sm">{{ settings?.mokebName || 'موکب' }}</div>
              <div class="text-xs text-slate-500">{{ activeEvent?.name }} (سال {{ activeEvent?.year }})</div>
            </div>
          </div>
          <UBadge color="primary" variant="subtle">{{ receipt.title }}</UBadge>
        </div>

        <div class="space-y-2 text-sm">
          <div class="flex justify-between">
            <span class="text-slate-500">شخص / طرف حساب:</span>
            <strong class="font-bold">{{ receipt.personName }}</strong>
          </div>
          <div class="flex justify-between">
            <span class="text-slate-500">مبلغ:</span>
            <strong class="font-extrabold text-primary-600 text-base tabular-nums">
              {{ formatMoney(receipt.amount, receipt.currency) }}
            </strong>
          </div>
          <div class="flex justify-between">
            <span class="text-slate-500">تاریخ و ساعت:</span>
            <span class="text-xs">{{ getJalaliParts(receipt.occurredAt).fullFa }}</span>
          </div>
          <div v-if="receipt.description" class="pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
            <span class="font-semibold">توضیحات:</span> {{ receipt.description }}
          </div>
        </div>

        <div class="pt-4 border-t border-slate-200 dark:border-slate-800 flex justify-between items-center text-[11px] text-slate-400">
          <span>مهر و امضای خادم موکب</span>
          <span>تنظیم‌شده در سامانه حسابداری موکب</span>
        </div>
      </div>

      <div class="flex justify-end gap-2 mt-4 no-print">
        <UButton color="neutral" variant="ghost" label="بستن" @click="emit('update:open', false)" />
        <UButton icon="i-lucide-printer" color="primary" label="چاپ رسید" @click="printReceipt" />
      </div>
    </template>
  </UModal>
</template>

<script setup lang="ts">
import { formatMoney, getJalaliParts, type CurrencyCode } from '~~/shared/utils/format'

export interface ReceiptData {
  title: string
  personName: string
  amount: number
  currency: CurrencyCode
  occurredAt: number
  description?: string | null
}

defineProps<{
  open: boolean
  receipt: ReceiptData | null
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
}>()

const { settings, activeEvent } = useAppContext()

function printReceipt() {
  if (typeof window !== 'undefined') window.print()
}
</script>
