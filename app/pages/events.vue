<template>
  <div class="space-y-5">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <div class="flex items-center gap-2">
          <h1 class="text-xl font-bold">مراسم‌ها و سال‌های مالی</h1>
          <PageHelp hash="events" />
        </div>
        <p class="text-sm text-slate-500 mt-0.5">
          تعریف، ویرایش، انتخاب مراسم فعال و قفل کردن دوره‌های گذشته (اربعین، عید غدیر، وفات و...)
        </p>
      </div>
      <div class="flex flex-wrap gap-2 no-print">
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

    <!-- Events Table (Nuxt UI UTable) -->
    <UCard>
      <UTable
        :data="filteredEvents"
        :columns="eventColumns"
        empty="مراسمی یافت نشد."
        :ui="{ root: 'overflow-x-auto', base: 'min-w-[640px] w-full', th: 'whitespace-nowrap', td: 'whitespace-nowrap' }"
        class="w-full"
      >
        <template #name-cell="{ row }">
          <div class="flex items-center gap-2 font-bold">
            <span>{{ row.original.name }}</span>
            <UBadge v-if="row.original.id === activeEventId" color="primary" variant="solid">فعال</UBadge>
          </div>
        </template>

        <template #year-cell="{ row }">
          <span class="tabular-nums">{{ row.original.year }}</span>
        </template>

        <template #status-cell="{ row }">
          <UBadge :color="row.original.isLocked ? 'error' : 'success'" variant="subtle">
            {{ row.original.isLocked ? 'قفل‌شده' : 'باز' }}
          </UBadge>
        </template>

        <template #description-cell="{ row }">
          <span class="text-xs text-slate-500 max-w-xs truncate block">{{ row.original.description || '—' }}</span>
        </template>

        <template #actions-cell="{ row }">
          <div class="flex items-center gap-1 no-print">
            <UTooltip v-if="row.original.id !== activeEventId" text="انتخاب به‌عنوان فعال">
              <UButton
                size="xs"
                variant="soft"
                color="primary"
                icon="i-lucide-check-circle"
                aria-label="انتخاب به‌عنوان فعال"
                :loading="busyEventId === row.original.id"
                @click="askConfirm('activate', row.original)"
              />
            </UTooltip>
            <UTooltip v-if="isAdmin" :text="row.original.isLocked ? 'باز کردن قفل' : 'قفل کردن مراسم'">
              <UButton
                size="xs"
                variant="ghost"
                :color="row.original.isLocked ? 'success' : 'warning'"
                :icon="row.original.isLocked ? 'i-lucide-unlock' : 'i-lucide-lock'"
                :aria-label="row.original.isLocked ? 'باز کردن قفل' : 'قفل کردن مراسم'"
                :loading="busyEventId === row.original.id"
                @click="askConfirm('toggleLock', row.original)"
              />
            </UTooltip>
            <UTooltip v-if="isAdmin" text="ویرایش مراسم">
              <UButton
                size="xs"
                variant="ghost"
                color="neutral"
                icon="i-lucide-pencil"
                aria-label="ویرایش مراسم"
                @click="openEditModal(row.original)"
              />
            </UTooltip>
            <UTooltip v-if="isAdmin" text="حذف مراسم">
              <UButton
                size="xs"
                variant="ghost"
                color="error"
                icon="i-lucide-trash-2"
                aria-label="حذف مراسم"
                :loading="busyEventId === row.original.id"
                @click="askConfirm('delete', row.original)"
              />
            </UTooltip>
          </div>
        </template>
      </UTable>
    </UCard>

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

    <!-- Confirm Action Modal (Activate / Lock-Unlock / Delete) -->
    <UModal v-model:open="confirmOpen" :title="confirmTitle">
      <template #body>
        <div class="space-y-4 text-sm">
          <UAlert
            :color="confirmAction === 'delete' ? 'error' : (confirmAction === 'toggleLock' ? 'warning' : 'primary')"
            variant="subtle"
            :icon="confirmAction === 'delete' ? 'i-lucide-alert-triangle' : 'i-lucide-help-circle'"
            :title="confirmHeading"
            :description="confirmDescription"
          />
          <div class="flex justify-end gap-2">
            <UButton color="neutral" variant="ghost" label="انصراف" @click="confirmOpen = false" />
            <UButton
              :color="confirmAction === 'delete' ? 'error' : (confirmAction === 'toggleLock' ? 'warning' : 'primary')"
              :loading="busyEventId !== null"
              :label="confirmButtonLabel"
              @click="executeConfirmedAction"
            />
          </div>
        </div>
      </template>
    </UModal>
  </div>
</template>

<script setup lang="ts">
import type { TableColumn } from '@nuxt/ui'
import type { MokebEvent } from '~/composables/useAppContext'
import { toPersianDigits } from '~~/shared/utils/format'

const toast = useToast()
const { events, activeEventId, isAdmin, refreshBootstrap, switchEvent } = useAppContext()

const eventColumns: TableColumn<MokebEvent>[] = [
  { id: 'name', accessorKey: 'name', header: 'نام مراسم' },
  { id: 'year', accessorKey: 'year', header: 'سال' },
  { id: 'status', header: 'وضعیت' },
  { id: 'description', accessorKey: 'description', header: 'توضیحات' },
  { id: 'actions', header: 'عملیات' }
]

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
const confirmOpen = ref(false)
const confirmAction = ref<'activate' | 'toggleLock' | 'delete'>('activate')
const confirmTarget = ref<MokebEvent | null>(null)

const confirmTitle = computed(() => {
  if (confirmAction.value === 'delete') return 'تایید حذف مراسم'
  if (confirmAction.value === 'toggleLock') return confirmTarget.value?.isLocked ? 'تایید باز کردن قفل' : 'تایید قفل کردن مراسم'
  return 'تایید تغییر مراسم فعال'
})

const confirmHeading = computed(() => {
  const name = confirmTarget.value?.name || ''
  if (confirmAction.value === 'delete') return `آیا از حذف کامل مراسم «${name}» مطمئن هستید؟`
  if (confirmAction.value === 'toggleLock') {
    return confirmTarget.value?.isLocked
      ? `آیا قفل مراسم «${name}» باز شود؟`
      : `آیا مراسم «${name}» قفل شود؟`
  }
  return `آیا مراسم «${name}» به‌عنوان مراسم فعال انتخاب شود؟`
})

const confirmDescription = computed(() => {
  if (confirmAction.value === 'delete') {
    return 'تمام تراکنش‌ها، فاکتورها، پرونده‌های قرض/اقساط و گردش انبار مربوط به این مراسم به‌طور کامل حذف می‌شوند.'
  }
  if (confirmAction.value === 'toggleLock') {
    return confirmTarget.value?.isLocked
      ? 'پس از باز شدن قفل، امکان ثبت و ویرایش اطلاعات در این مراسم مجدداً فعال می‌شود.'
      : 'پس از قفل شدن، امکان تغییر یا ثبت اطلاعات جدید در این مراسم بسته می‌شود.'
  }
  return 'از این لحظه تمام صفحات داشبورد، ارزها، انبار و گزارش‌ها اطلاعات این مراسم را نمایش می‌دهند.'
})

const confirmButtonLabel = computed(() => {
  if (confirmAction.value === 'delete') return 'بله، حذف شود'
  if (confirmAction.value === 'toggleLock') return confirmTarget.value?.isLocked ? 'بله، باز شود' : 'بله، قفل شود'
  return 'بله، فعال شود'
})

function askConfirm(action: 'activate' | 'toggleLock' | 'delete', ev: MokebEvent) {
  confirmAction.value = action
  confirmTarget.value = ev
  confirmOpen.value = true
}

async function executeConfirmedAction() {
  const ev = confirmTarget.value
  if (!ev) return
  busyEventId.value = ev.id
  try {
    if (confirmAction.value === 'activate') {
      await switchEvent(ev.id)
      await refreshBootstrap()
      toast.add({ title: 'مراسم فعال تغییر کرد', color: 'success' })
    } else if (confirmAction.value === 'toggleLock') {
      await $fetch(`/api/events/${ev.id}`, {
        method: 'PATCH',
        body: { isLocked: !ev.isLocked }
      })
      await refreshBootstrap()
      toast.add({ title: ev.isLocked ? 'قفل مراسم باز شد' : 'مراسم قفل شد', color: 'success' })
    } else if (confirmAction.value === 'delete') {
      await $fetch(`/api/events/${ev.id}`, { method: 'DELETE' })
      await refreshBootstrap()
      toast.add({ title: `مراسم «${ev.name}» حذف شد`, color: 'success' })
    }
    confirmOpen.value = false
  } catch (err: unknown) {
    const e = err as { data?: { statusMessage?: string } }
    toast.add({ title: e?.data?.statusMessage || 'خطا در انجام عملیات', color: 'error' })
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
