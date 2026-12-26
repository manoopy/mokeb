<template>
  <UInputTime
    :model-value="timeValue"
    :hour-cycle="24"
    icon="i-lucide-clock"
    dir="ltr"
    class="w-full"
    @update:model-value="onUpdate"
  />
</template>

<script setup lang="ts">
import { Time } from '@internationalized/date'
import { toAsciiDigits } from '~~/shared/utils/format'

const props = defineProps<{
  modelValue?: string
}>()

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()

const timeValue = computed(() => {
  const clean = toAsciiDigits(props.modelValue || '12:00').trim()
  const [hhRaw, mmRaw] = clean.split(':').map((n) => parseInt(n, 10))
  const hh = Number.isNaN(hhRaw) ? 12 : Math.min(23, Math.max(0, hhRaw))
  const mm = Number.isNaN(mmRaw) ? 0 : Math.min(59, Math.max(0, mmRaw))
  return new Time(hh, mm)
})

function onUpdate(val: unknown) {
  if (!val || typeof val !== 'object') return
  const t = val as { hour: number; minute: number }
  const pad = (n: number) => String(n).padStart(2, '0')
  emit('update:modelValue', `${pad(t.hour)}:${pad(t.minute)}`)
}
</script>
