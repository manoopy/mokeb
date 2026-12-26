<template>
  <div class="space-y-5">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-xl font-bold">مراسم‌ها و سال‌های مالی</h1>
        <p class="text-sm text-slate-500 mt-0.5">
          تعریف، ویرایش، انتخاب مراسم فعال و قفل کردن دوره‌های گذشته (اربعین، عید غدیر، وفات و...)
        </p>
      </div>
      <div class="flex flex-wrap gap-2 no-print">
        <PageHelp hash="events" />
        <UButton
          v-if="isAdmin"
          icon="i-lucide-plus"
          color="primary"
          label="مراسم جدید"
          @click="openCreateModal"
        />
      </div>
    </div>

    <!-- Search & Filter -->
    <UCard class="no-print">
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <UFormField label="جستجو در نام یا سال مراسم">
          <UInput v-model="search" placeholder="مثلاً اربعین یا ۱۴۰۴..." icon="i-lucide-search" class="w-full" />
        </UFormField>
        <UFormField label="وضعیت قفل">
          <USelect
            v-model="lockFilter"
            :items="[
              { label: 'همه مراسم‌ها', value: 'all' },
              { label: 'فقط باز', value: 'open' },
              { label: 'فقط قفل‌شده', value: 'locked' }
            ]"
            value-key="value"
            label-key="label"
            class="w-full"
          />
        </UFormField>
        <div class="flex items-end text-xs text-slate-500 pb-2">
          تعداد کل: <strong class="mx-1 text-slate-800 dark:text-slate-200">{{ toPersianDigits(filteredEvents.length) }}</strong> مراسم
        </div>
      </div>
    </UCard>

    <!-- Events List -->
    <div v-if="!filteredEvents.length" class="text-center py-10 text-slate-500 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800">
      مراسمی یافت نشد.
    </div>

    <div v-else class="grid grid-cols-1 md:grid-cols-2 gap-4">
      <UCard
        v-for="ev in filteredEvents"
        :key="ev.id"
        class="border-r-4"
        :class="ev.id === activeEventId ? 'border-r-primary-500' : (ev.isLocked ? 'border-r-rose-400' : 'border-r-slate-300 dark:border-r-slate-700')"
      >
        <div class="flex items-start justify-between gap-2 mb-2">
          <div>
            <div class="flex items-center gap-2 flex-wrap">
              <h3 class="font-bold text-base">{{ ev.name }}</h3>
              <UBadge color="neutral" variant="subtle" size="xs">سال {{ ev.year }}</UBadge>
              <UBadge v-if="ev.id === activeEventId" color="primary" variant="solid" size="xs">فعال</UBadge>
              <UBadge :color="ev.isLocked ? 'error' : 'success'" variant="subtle" size="xs">
                {{ ev.isLocked ? 'قفل‌شده' : 'باز' }}
              </UBadge>
            </div>
            <p v-if="ev.description" class="text-xs text-slate-500 mt-1.5">{{ ev.description }}</p>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-2 pt-3 mt-3 border-t border-slate-100 dark:border-slate-800 no-print">
          <UButton
            v-if="ev.id !== activeEventId"
            size="xs"
            variant="soft"
            color="primary"
            icon="i-lucide-check-circle"
            label="انتخاب به‌عنوان فعال"
            :loading="busyEventId === ev.id"
            @click="activateEvent(ev.id)"
          />
          <UButton
            v-if="isAdmin"
            size="xs"
            variant="outline"
            color="neutral"
            icon="i-lucide-pencil"
            label="ویرایش"
            @click="openEditModal(ev)"
          />
          <UButton
            v-if="isAdmin"
            size="xs"
            variant="outline"
            :color="ev.isLocked ? 'success' : 'error'"
            :icon="ev.isLocked ? 'i-lucide-unlock' : 'i-lucide-lock'"
            :label="ev.isLocked ? 'باز کردن قفل' : 'قفل کردن'"
            :loading="busyEventId === ev.id"
            @click="toggleLock(ev)"
          />
        </div>
      </UCard>
    </div>

    <!-- Create Event Modal -->
    <UModal v-model:open="createModalOpen" title="ایجاد مراسم / سال جدید">
      <template #body>
        <form class="space-y-4" @submit.prevent="createEvent">
          <UFormField label="نام مراسم (مثلاً اربعین ۱۴۰۵، عید غدیر، وفات ام‌البنین)">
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
            <UButton color="neutral" variant="ghost" label="انصراف" @click="createModalOpen = false" />
            <UButton type="submit" color="primary" :loading="saving" label="ایجاد مراسم" />
          </div>
        </form>
      </template>
    </UModal>

    <!-- Edit Event Modal -->
    <UModal v-model:open="editModalOpen" title="ویرایش مشخصات مراسم">
      <template #body>
        <form class="space-y-4" @submit.prevent="saveEdit">
          <UFormField label="نام مراسم">
            <UInput v-model="editForm.name" class="w-full" required />
          </UFormField>
          <UFormField label="سال">
            <UInput v-model="editForm.year" class="w-full" required />
          </UFormField>
          <UFormField label="توضیحات">
            <UTextarea v-model="editForm.description" class="w-full" />
          </UFormField>
          <div class="flex justify-end gap-2">
            <UButton color="neutral" variant="ghost" label="انصراف" @click="editModalOpen = false" />
            <UButton type="submit" color="primary" :loading="saving" label="ذخیره تغییرات" />
          </div>
        </form>
      </template>
    </UModal>
  </div>
</template>

<script setup lang="ts">
import type { MokebEvent } from '~/composables/useAppContext'
import { toPersianDigits } from '~~/shared/utils/format'

const toast = useToast()
const { events, activeEventId, isAdmin, refreshBootstrap, switchEvent } = useAppContext()

const search = ref('')
const lockFilter = ref<'all' | 'open' | 'locked'>('all')
const saving = ref(false)

const filteredEvents = computed(() => {
  const q = search.value.trim()
  return events.value.filter((ev) => {
    if (lockFilter.value === 'open' && ev.isLocked) return false
    if (lockFilter.value === 'locked' && !ev.isLocked) return false
    if (q && !ev.name.includes(q) && !ev.year.includes(q) && !(ev.description && ev.description.includes(q))) {
      return false
    }
    return true
  })
})

const busyEventId = ref<number | null>(null)

async function activateEvent(id: number) {
  busyEventId.value = id
  try {
    await switchEvent(id)
    await refreshBootstrap()
    toast.add({ title: 'مراسم فعال تغییر کرد', color: 'success' })
  } finally {
    busyEventId.value = null
  }
}

async function toggleLock(ev: MokebEvent) {
  busyEventId.value = ev.id
  try {
    await $fetch(`/api/events/${ev.id}`, {
      method: 'PATCH',
      body: { isLocked: !ev.isLocked }
    })
    await refreshBootstrap()
    toast.add({ title: ev.isLocked ? 'قفل مراسم باز شد' : 'مراسم قفل شد', color: 'success' })
  } finally {
    busyEventId.value = null
  }
}

const createModalOpen = ref(false)
const newEvent = reactive({ name: '', year: '۱۴۰۵', description: '', carryOverFromEventId: 0 })

function openCreateModal() {
  newEvent.name = ''
  newEvent.year = '۱۴۰۵'
  newEvent.description = ''
  newEvent.carryOverFromEventId = 0
  createModalOpen.value = true
}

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
    createModalOpen.value = false
  } finally {
    saving.value = false
  }
}

const editModalOpen = ref(false)
const editForm = reactive({ id: 0, name: '', year: '', description: '' })

function openEditModal(ev: MokebEvent) {
  editForm.id = ev.id
  editForm.name = ev.name
  editForm.year = ev.year
  editForm.description = ev.description || ''
  editModalOpen.value = true
}

async function saveEdit() {
  saving.value = true
  try {
    await $fetch(`/api/events/${editForm.id}`, {
      method: 'PATCH',
      body: {
        name: editForm.name,
        year: editForm.year,
        description: editForm.description
      }
    })
    await refreshBootstrap()
    toast.add({ title: 'مشخصات مراسم ویرایش شد', color: 'success' })
    editModalOpen.value = false
  } catch (err: unknown) {
    const e = err as { data?: { statusMessage?: string } }
    toast.add({ title: e?.data?.statusMessage || 'خطا در ویرایش', color: 'error' })
  } finally {
    saving.value = false
  }
}
</script>
