<template>
  <UPopover v-model:open="open">
    <UButton
      color="neutral"
      variant="outline"
      icon="i-lucide-clock"
      class="w-full justify-between font-normal"
    >
      <span class="tabular-nums font-mono" dir="ltr">{{ toPersianDigits(normalizedTime) }}</span>
    </UButton>

    <template #content>
      <div class="p-3 w-64 space-y-3" dir="rtl">
        <div class="text-xs font-semibold text-slate-500">انتخاب ساعت و دقیقه</div>
        <div class="grid grid-cols-2 gap-2">
          <UFormField label="دقیقه">
            <USelect
              :model-value="minute"
              :items="minuteOptions"
              value-key="value"
              label-key="label"
              size="sm"
              class="w-full"
              @update:model-value="setMinute(Number($event))"
            />
          </UFormField>
          <UFormField label="ساعت">
            <USelect
              :model-value="hour"
              :items="hourOptions"
              value-key="value"
              label-key="label"
              size="sm"
              class="w-full"
              @update:model-value="setHour(Number($event))"
            />
          </UFormField>
        </div>
        <div class="flex items-center justify-between pt-1 border-t border-slate-100 dark:border-slate-800">
          <UButton size="xs" variant="soft" color="primary" label="ساعت الان" @click="setNow" />
          <UButton size="xs" variant="solid" color="neutral" label="تایید" @click="open = false" />
        </div>
      </div>
    </template>
  </UPopover>
</template>

<script setup lang="ts">
import { getJalaliParts, toAsciiDigits, toPersianDigits } from '~~/shared/utils/format'

const props = defineProps<{
  modelValue?: string
}>()

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()

const open = ref(false)
const pad = (n: number) => String(n).padStart(2, '0')

const parsed = computed(() => {
  const clean = toAsciiDigits(props.modelValue || '12:00').trim()
  const [hhRaw, mmRaw] = clean.split(':').map((n) => parseInt(n, 10))
  const hh = Number.isNaN(hhRaw) ? 12 : Math.min(23, Math.max(0, hhRaw))
  const mm = Number.isNaN(mmRaw) ? 0 : Math.min(59, Math.max(0, mmRaw))
  return { hh, mm }
})

const hour = computed(() => parsed.value.hh)
const minute = computed(() => parsed.value.mm)
const normalizedTime = computed(() => `${pad(hour.value)}:${pad(minute.value)}`)

const hourOptions = Array.from({ length: 24 }, (_, i) => ({
  label: toPersianDigits(pad(i)),
  value: i
}))

const minuteOptions = Array.from({ length: 60 }, (_, i) => ({
  label: toPersianDigits(pad(i)),
  value: i
}))

function setHour(h: number) {
  emit('update:modelValue', `${pad(h)}:${pad(minute.value)}`)
}

function setMinute(m: number) {
  emit('update:modelValue', `${pad(hour.value)}:${pad(m)}`)
}

function setNow() {
  emit('update:modelValue', getJalaliParts(Date.now()).timeStr)
  open.value = false
}
</script>
