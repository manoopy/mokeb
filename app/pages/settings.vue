<template>
  <div class="space-y-6">
    <div>
      <h1 class="text-xl font-bold">تنظیمات موکب، مراسم‌ها، کاربران و پشتیبان‌گیری</h1>
      <p class="text-sm text-slate-500 mt-0.5">مدیریت نام و لوگوی موکب، باز کردن مراسم سال جدید و قفل کردن حساب‌های گذشته</p>
    </div>

    <UAlert
      v-if="!isAdmin"
      color="warning"
      variant="subtle"
      icon="i-lucide-shield-alert"
      title="دسترسی محدود"
      description="تغییر تنظیمات موکب، ایجاد یا قفل کردن مراسم، مدیریت کاربران و دریافت بکاپ فقط توسط مدیر کل امکان‌پذیر است."
    />

    <!-- Mokeb Branding -->
    <UCard v-if="isAdmin">
      <template #header>
        <h2 class="font-bold">نام و لوگوی موکب (سربرگ برنامه و چاپ)</h2>
      </template>
      <form class="space-y-4 max-w-xl" @submit.prevent="saveBranding">
        <UFormField label="نام موکب">
          <UInput v-model="mokebName" class="w-full" required />
        </UFormField>
        <UFormField label="لوگوی موکب (انتخاب تصویر)">
          <div class="flex items-center gap-4">
            <img v-if="logoDataUrl" :src="logoDataUrl" class="w-16 h-16 rounded-xl object-cover border border-slate-200">
            <input type="file" accept="image/*" class="text-xs" @change="onLogoSelect">
            <UButton v-if="logoDataUrl" size="xs" color="error" variant="ghost" label="حذف لوگو" @click="logoDataUrl = null" />
          </div>
        </UFormField>
        <UButton type="submit" color="primary" :loading="saving" label="ذخیره نام و لوگو" />
      </form>
    </UCard>

    <!-- Events / Ceremonies Management -->
    <UCard>
      <template #header>
        <div class="flex items-center justify-between">
          <h2 class="font-bold">مراسم‌ها و سال‌های مالی (اربعین، عید غدیر، وفات...)</h2>
          <UButton v-if="isAdmin" size="sm" icon="i-lucide-plus" color="primary" label="مراسم جدید" @click="eventModalOpen = true" />
        </div>
      </template>
      <div class="divide-y divide-slate-100 dark:divide-slate-800">
        <div v-for="ev in events" :key="ev.id" class="py-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div class="flex items-center gap-2">
              <span class="font-bold">{{ ev.name }}</span>
              <UBadge color="neutral" variant="subtle" size="xs">{{ ev.year }}</UBadge>
              <UBadge v-if="ev.id === activeEventId" color="primary" variant="subtle" size="xs">فعال</UBadge>
              <UBadge :color="ev.isLocked ? 'error' : 'success'" variant="subtle" size="xs">
                {{ ev.isLocked ? 'قفل‌شده' : 'باز' }}
              </UBadge>
            </div>
            <div v-if="ev.description" class="text-xs text-slate-500 mt-0.5">{{ ev.description }}</div>
          </div>
          <div class="flex gap-2">
            <UButton
              v-if="ev.id !== activeEventId"
              size="xs"
              variant="soft"
              color="primary"
              label="انتخاب به‌عنوان فعال"
              @click="activateEvent(ev.id)"
            />
            <UButton
              v-if="isAdmin"
              size="xs"
              variant="outline"
              :color="ev.isLocked ? 'success' : 'error'"
              :icon="ev.isLocked ? 'i-lucide-unlock' : 'i-lucide-lock'"
              :label="ev.isLocked ? 'باز کردن قفل' : 'قفل کردن مراسم'"
              @click="toggleLock(ev)"
            />
          </div>
        </div>
      </div>
    </UCard>

    <!-- Users Management (Admin Only) -->
    <UCard v-if="isAdmin">
      <template #header>
        <div class="flex items-center justify-between">
          <h2 class="font-bold">کاربران سیستم (مدیر و کاربر محدود)</h2>
          <UButton size="sm" icon="i-lucide-user-plus" color="neutral" variant="outline" label="کاربر جدید" @click="userModalOpen = true" />
        </div>
      </template>
      <div class="divide-y divide-slate-100 dark:divide-slate-800">
        <div v-for="u in usersList ?? []" :key="u.id" class="py-2.5 flex items-center justify-between text-sm">
          <div>
            <span class="font-bold">{{ u.displayName }}</span>
            <span class="text-xs text-slate-500 mr-2">(@{{ u.username }})</span>
            <UBadge :color="u.role === 'admin' ? 'primary' : 'neutral'" variant="subtle" size="xs" class="mr-2">
              {{ u.role === 'admin' ? 'مدیر' : 'کاربر محدود' }}
            </UBadge>
          </div>
          <UBadge :color="u.isActive ? 'success' : 'error'" variant="soft" size="xs">
            {{ u.isActive ? 'فعال' : 'غیرفعال' }}
          </UBadge>
        </div>
      </div>
    </UCard>

    <!-- Backup (Admin Only) -->
    <UCard v-if="isAdmin">
      <template #header>
        <h2 class="font-bold">پشتیبان‌گیری از کل اطلاعات (Backup)</h2>
      </template>
      <p class="text-sm text-slate-500 mb-3">
        تمام حساب‌ها، تراکنش‌ها، متبرعین و انبار در یک فایل دیتابیس SQLite ذخیره می‌شوند. پیشنهاد می‌شود در پایان هر هفته یا پایان هر مراسم یک نسخه پشتیبان دانلود کنید.
      </p>
      <UButton
        icon="i-lucide-database-backup"
        color="primary"
        variant="soft"
        label="دانلود فایل پشتیبان دیتابیس (.db)"
        @click="downloadBackup"
      />
    </UCard>

    <!-- Create Event Modal -->
    <UModal v-model:open="eventModalOpen" title="ایجاد مراسم / سال جدید">
      <template #body>
        <form class="space-y-4" @submit.prevent="createEvent">
          <UFormField label="نام مراسم (مثلاً اربعین ۱۴۰۵ یا عید غدیر ۱۴۰۵)">
            <UInput v-model="newEvent.name" class="w-full" required />
          </UFormField>
          <UFormField label="سال">
            <UInput v-model="newEvent.year" placeholder="مثلاً ۱۴۰۵" class="w-full" required />
          </UFormField>
          <UFormField label="انتقال مانده کالاهای انبار از مراسم قبلی">
            <USelect
              v-model="newEvent.carryOverFromEventId"
              :items="[
                { label: 'بدون انتقال انبار', value: 0 },
                ...events.map((e) => ({ label: `انتقال مانده از ${e.name} (${e.year})`, value: e.id }))
              ]"
              value-key="value"
              label-key="label"
              class="w-full"
            />
          </UFormField>
          <UFormField label="توضیحات">
            <UTextarea v-model="newEvent.description" class="w-full" />
          </UFormField>
          <div class="flex justify-end gap-2">
            <UButton color="neutral" variant="ghost" label="انصراف" @click="eventModalOpen = false" />
            <UButton type="submit" color="primary" :loading="saving" label="ایجاد مراسم" />
          </div>
        </form>
      </template>
    </UModal>

    <!-- Create User Modal -->
    <UModal v-model:open="userModalOpen" title="تعریف کاربر جدید">
      <template #body>
        <form class="space-y-4" @submit.prevent="createUser">
          <UFormField label="نام نمایشی">
            <UInput v-model="newUser.displayName" class="w-full" required />
          </UFormField>
          <UFormField label="نام کاربری (انگلیسی)">
            <UInput v-model="newUser.username" dir="ltr" class="w-full" required />
          </UFormField>
          <UFormField label="رمز عبور (حداقل ۴ کاراکتر)">
            <UInput v-model="newUser.password" type="password" dir="ltr" class="w-full" required />
          </UFormField>
          <UFormField label="نقش دسترسی">
            <USelect
              v-model="newUser.role"
              :items="[
                { label: 'کاربر محدود (ثبت روزانه بدون تغییر حساب‌های قفل‌شده)', value: 'operator' },
                { label: 'مدیر کل (دسترسی کامل)', value: 'admin' }
              ]"
              value-key="value"
              label-key="label"
              class="w-full"
            />
          </UFormField>
          <div class="flex justify-end gap-2">
            <UButton color="neutral" variant="ghost" label="انصراف" @click="userModalOpen = false" />
            <UButton type="submit" color="primary" :loading="saving" label="ایجاد کاربر" />
          </div>
        </form>
      </template>
    </UModal>
  </div>
</template>

<script setup lang="ts">
import type { MokebEvent } from '~/composables/useAppContext'

const toast = useToast()
const { settings, events, activeEventId, isAdmin, refreshBootstrap, switchEvent } = useAppContext()

const saving = ref(false)
const mokebName = ref(settings.value?.mokebName ?? '')
const logoDataUrl = ref<string | null>(settings.value?.logoDataUrl ?? null)

watch(settings, (s) => {
  if (s) {
    mokebName.value = s.mokebName
    logoDataUrl.value = s.logoDataUrl ?? null
  }
})

const { data: usersList, refresh: refreshUsers } = await useFetch('/api/users', {
  immediate: isAdmin.value
})

function onLogoSelect(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (!file) return
  const reader = new FileReader()
  reader.onload = () => {
    logoDataUrl.value = String(reader.result)
  }
  reader.readAsDataURL(file)
}

async function saveBranding() {
  saving.value = true
  try {
    await $fetch('/api/settings', {
      method: 'PUT',
      body: { mokebName: mokebName.value, logoDataUrl: logoDataUrl.value }
    })
    await refreshBootstrap()
    toast.add({ title: 'تنظیمات موکب ذخیره شد', color: 'success' })
  } finally {
    saving.value = false
  }
}

async function activateEvent(id: number) {
  await switchEvent(id)
  await refreshBootstrap()
  toast.add({ title: 'مراسم فعال تغییر کرد', color: 'success' })
}

async function toggleLock(ev: MokebEvent) {
  await $fetch(`/api/events/${ev.id}`, {
    method: 'PATCH',
    body: { isLocked: !ev.isLocked }
  })
  await refreshBootstrap()
  toast.add({ title: ev.isLocked ? 'قفل مراسم باز شد' : 'مراسم قفل شد', color: 'success' })
}

const eventModalOpen = ref(false)
const newEvent = reactive({ name: '', year: '۱۴۰۵', description: '', carryOverFromEventId: 0 })

async function createEvent() {
  saving.value = true
  try {
    await $fetch('/api/events', {
      method: 'POST',
      body: {
        ...newEvent,
        carryOverFromEventId: newEvent.carryOverFromEventId || null
      }
    })
    await refreshBootstrap()
    toast.add({ title: 'مراسم جدید ایجاد و فعال شد', color: 'success' })
    eventModalOpen.value = false
    newEvent.name = ''
    newEvent.description = ''
  } finally {
    saving.value = false
  }
}

const userModalOpen = ref(false)
const newUser = reactive({ displayName: '', username: '', password: '', role: 'operator' as 'admin' | 'operator' })

async function createUser() {
  saving.value = true
  try {
    await $fetch('/api/users', { method: 'POST', body: newUser })
    await refreshUsers()
    toast.add({ title: 'کاربر جدید ایجاد شد', color: 'success' })
    userModalOpen.value = false
    newUser.displayName = ''
    newUser.username = ''
    newUser.password = ''
  } catch (err: unknown) {
    const e = err as { data?: { statusMessage?: string } }
    toast.add({ title: e?.data?.statusMessage || 'خطا', color: 'error' })
  } finally {
    saving.value = false
  }
}

function downloadBackup() {
  window.location.href = '/api/backup/export'
}
</script>
