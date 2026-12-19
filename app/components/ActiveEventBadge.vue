<template>
  <div
    v-if="activeEvent"
    class="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-xl border text-xs sm:text-sm"
    :class="isEventLocked
      ? 'bg-rose-50/70 border-rose-200 text-rose-800 dark:bg-rose-950/30 dark:border-rose-900 dark:text-rose-200'
      : 'bg-primary-50/70 border-primary-200 text-primary-900 dark:bg-primary-950/30 dark:border-primary-900 dark:text-primary-200'"
  >
    <div class="flex items-center gap-2 flex-wrap">
      <UIcon name="i-lucide-calendar-check" class="w-4 h-4 shrink-0" />
      <span>اطلاعات این صفحه مربوط به مراسم:</span>
      <strong class="font-bold">{{ activeEvent.name }}</strong>
      <UBadge color="neutral" variant="solid" size="xs">سال {{ activeEvent.year }}</UBadge>
      <span v-if="extraNote" class="text-xs opacity-80">({{ extraNote }})</span>
    </div>
    <UBadge :color="isEventLocked ? 'error' : 'success'" variant="subtle" size="xs" :icon="isEventLocked ? 'i-lucide-lock' : 'i-lucide-unlock'">
      {{ isEventLocked ? 'دوره بسته و قفل‌شده' : 'دوره باز (قابل ثبت)' }}
    </UBadge>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  extraNote?: string
}>()

const { activeEvent, isEventLocked } = useAppContext()
</script>
