<template>
  <div class="min-h-screen bg-gradient-to-br from-emerald-950 via-slate-900 to-slate-950 flex items-center justify-center p-4">
    <UCard class="w-full max-w-md shadow-2xl">
      <div class="text-center space-y-3 mb-6">
        <img
          v-if="settings?.logoDataUrl"
          :src="settings.logoDataUrl"
          alt="لوگوی موکب"
          class="w-16 h-16 rounded-2xl mx-auto object-cover border border-slate-200"
        >
        <div
          v-else
          class="w-16 h-16 rounded-2xl mx-auto bg-emerald-600 text-white flex items-center justify-center text-2xl font-bold"
        >
          م
        </div>
        <h1 class="text-xl font-bold">
          {{ settings?.mokebName || 'سامانه حسابداری موکب' }}
        </h1>
        <p class="text-sm text-slate-500">
          برای ورود نام کاربری و رمز عبور خود را وارد کنید
        </p>
      </div>

      <form class="space-y-4" @submit.prevent="handleLogin">
        <UFormField label="نام کاربری">
          <UInput
            v-model="username"
            placeholder="مثلاً admin"
            icon="i-lucide-user"
            class="w-full"
            autocomplete="username"
            required
          />
        </UFormField>

        <UFormField label="رمز عبور">
          <UInput
            v-model="password"
            type="password"
            placeholder="رمز عبور"
            icon="i-lucide-lock"
            class="w-full"
            autocomplete="current-password"
            required
          />
        </UFormField>

        <UAlert
          v-if="errorMsg"
          color="error"
          variant="subtle"
          :title="errorMsg"
          icon="i-lucide-alert-circle"
        />

        <UButton
          type="submit"
          block
          size="lg"
          color="primary"
          :loading="loading"
          label="ورود به سامانه"
        />
      </form>

      <div class="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 space-y-1">
        <div>حساب پیش‌فرض مدیر: <code class="font-mono">admin</code> / رمز: <code class="font-mono">admin1234</code></div>
        <div>حساب پیش‌فرض کاربر محدود: <code class="font-mono">operator</code> / رمز: <code class="font-mono">123456</code></div>
      </div>
    </UCard>
  </div>
</template>

<script setup lang="ts">
definePageMeta({
  layout: false
})

const { settings, refreshBootstrap } = useAppContext()
const username = ref('')
const password = ref('')
const loading = ref(false)
const errorMsg = ref('')

onMounted(async () => {
  await refreshBootstrap()
})

async function handleLogin() {
  errorMsg.value = ''
  loading.value = true
  try {
    await $fetch('/api/auth/login', {
      method: 'POST',
      body: { username: username.value, password: password.value }
    })
    await refreshBootstrap()
    await navigateTo('/')
  } catch (err: unknown) {
    const e = err as { data?: { statusMessage?: string }; statusMessage?: string }
    errorMsg.value = e?.data?.statusMessage || e?.statusMessage || 'خطا در ورود'
  } finally {
    loading.value = false
  }
}
</script>
