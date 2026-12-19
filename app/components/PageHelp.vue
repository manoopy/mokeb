<template>
  <div>
    <UButton
      icon="i-lucide-help-circle"
      color="neutral"
      variant="soft"
      size="sm"
      :label="open ? 'بستن راهنما' : 'راهنمای این بخش'"
      class="no-print"
      @click="open = !open"
    />

    <UAlert
      v-if="open"
      color="info"
      variant="subtle"
      icon="i-lucide-book-open"
      :title="title"
      class="mt-3 no-print"
    >
      <template #description>
        <div class="space-y-2 text-xs sm:text-sm leading-relaxed mt-1">
          <div v-for="(item, idx) in items" :key="idx">
            <strong class="font-semibold">{{ item.heading }}:</strong>
            <span class="mr-1">{{ item.text }}</span>
          </div>
          <div class="pt-1">
            <UButton
              to="/guide"
              size="xs"
              variant="link"
              color="info"
              icon="i-lucide-arrow-left"
              label="مشاهده راهنمای جامع کل سامانه"
            />
          </div>
        </div>
      </template>
    </UAlert>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  title: string
  items: Array<{ heading: string; text: string }>
}>()

const open = ref(false)
</script>
