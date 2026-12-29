<template>
  <UTooltip text="راهنمای این بخش">
    <UButton
      :to="hash ? `/guide#${hash}` : '/guide'"
      icon="i-lucide-help-circle"
      color="info"
      variant="soft"
      size="xs"
      aria-label="راهنمای این بخش"
      class="no-print shrink-0 rounded-full"
    />
  </UTooltip>
</template>

<script setup lang="ts">
defineProps<{
  hash?: string
  title?: string
  items?: Array<{ heading: string; text: string }>
}>()
</script>
