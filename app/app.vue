<template>
  <UApp dir="rtl">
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
