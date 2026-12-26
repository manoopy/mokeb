<template>
  <div class="space-y-1">
    <UInput
      :model-value="displayValue"
      type="text"
      inputmode="numeric"
      dir="ltr"
      :placeholder="placeholder"
      :required="required"
      class="w-full font-mono"
      @update:model-value="onInput"
    />
    <div v-if="modelValue > 0" class="text-[11px] text-primary-600 dark:text-primary-400 font-medium">
      {{ humanReadable }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { CURRENCY_META, toAsciiDigits, toPersianDigits, type CurrencyCode } from '~~/shared/utils/format'

const props = defineProps<{
  modelValue: number
  currency?: CurrencyCode
  placeholder?: string
  required?: boolean
  max?: number
}>()

const emit = defineEmits<{
  'update:modelValue': [value: number]
}>()

const displayValue = computed(() => {
  const num = Number(props.modelValue || 0)
  if (!num) return ''
  return num.toLocaleString('en-US')
})

function onInput(raw: string) {
  const ascii = toAsciiDigits(String(raw)).replace(/[^\d]/g, '')
  let num = ascii ? parseInt(ascii, 10) : 0
  if (Number.isNaN(num)) num = 0
  if (props.max !== undefined && num > props.max) num = props.max
  emit('update:modelValue', num)
}

const humanReadable = computed(() => {
  const n = Math.round(Number(props.modelValue || 0))
  const unit = props.currency ? CURRENCY_META[props.currency].unit : ''
  if (n >= 1_000_000_000) {
    const bil = Math.floor(n / 1_000_000_000)
    const remMil = Math.floor((n % 1_000_000_000) / 1_000_000)
    return remMil > 0
      ? `${toPersianDigits(bil)} میلیارد و ${toPersianDigits(remMil)} میلیون ${unit}`
      : `${toPersianDigits(bil)} میلیارد ${unit}`
  }
  if (n >= 1_000_000) {
    const mil = Math.floor(n / 1_000_000)
    const remK = Math.floor((n % 1_000_000) / 1_000)
    return remK > 0
      ? `${toPersianDigits(mil)} میلیون و ${toPersianDigits(remK)} هزار ${unit}`
      : `${toPersianDigits(mil)} میلیون ${unit}`
  }
  return `${n.toLocaleString('fa-IR')} ${unit}`
})
</script>
