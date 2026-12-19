<template>
  <UButton
    :to="hash ? `/guide#${hash}` : '/guide'"
    icon="i-lucide-help-circle"
    color="neutral"
    variant="soft"
    size="sm"
    label="راهنمای این بخش"
    class="no-print"
  />
</template>

<script setup lang="ts">
defineProps<{
  hash?: string
  title?: string
  items?: Array<{ heading: string; text: string }>
}>()
</script>
