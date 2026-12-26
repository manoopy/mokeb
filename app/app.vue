<template>
  <UApp dir="rtl">
    <NuxtLoadingIndicator color="#10b981" :height="3" />
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
  </UApp>
</template>

<script setup lang="ts">
const { initTheme } = useThemeConfig()

onMounted(() => {
  initTheme()
})
</script>
