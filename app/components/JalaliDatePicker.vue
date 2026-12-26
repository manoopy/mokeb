<template>
  <UPopover v-model:open="open">
    <div class="flex items-center gap-1 w-full">
      <UButton
        color="neutral"
        variant="outline"
        icon="i-lucide-calendar"
        class="w-full justify-between font-normal"
        :class="modelValue ? 'text-slate-900 dark:text-slate-100' : 'text-slate-400'"
      >
        <span class="tabular-nums">{{ modelValue ? toPersianDigits(modelValue) : (placeholder || 'انتخاب تاریخ...') }}</span>
      </UButton>
      <UButton
        v-if="clearable && modelValue"
        icon="i-lucide-x"
        color="neutral"
        variant="ghost"
        size="xs"
        title="پاک کردن تاریخ"
        @click.stop="emit('update:modelValue', '')"
      />
    </div>

    <template #content>
      <div class="p-2" dir="rtl">
        <UCalendar
          :model-value="calendarValue"
          locale="fa-IR"
          @update:model-value="onSelectDate"
        />
      </div>
    </template>
  </UPopover>
</template>

<script setup lang="ts">
import { CalendarDate, PersianCalendar, getLocalTimeZone, toCalendar, today } from '@internationalized/date'
import { toAsciiDigits, toPersianDigits } from '~~/shared/utils/format'

const props = defineProps<{
  modelValue?: string | null
  placeholder?: string
  clearable?: boolean
}>()

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()

const open = ref(false)
const persianCal = new PersianCalendar()

const calendarValue = computed(() => {
  const raw = props.modelValue ? toAsciiDigits(props.modelValue).trim().replace(/-/g, '/') : ''
  const parts = raw.split('/').map((p) => parseInt(p, 10))
  if (parts.length === 3 && !parts.some(Number.isNaN)) {
    const [y, m, d] = parts as [number, number, number]
    try {
      return new CalendarDate(persianCal, y, m, d)
    } catch {
      // fallback to today
    }
  }
  return toCalendar(today(getLocalTimeZone()), persianCal)
})

function onSelectDate(val: unknown) {
  if (!val || typeof val !== 'object') return
  const d = val as { year: number; month: number; day: number }
  const pad = (n: number) => String(n).padStart(2, '0')
  emit('update:modelValue', `${d.year}/${pad(d.month)}/${pad(d.day)}`)
  open.value = false
}
</script>
