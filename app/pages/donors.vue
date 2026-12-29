<template>
  <div class="space-y-5">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <div class="flex items-center gap-2">
          <h1 class="text-xl font-bold">متبرعین و کمک‌های مردمی</h1>
          <PageHelp hash="donors" />
        </div>
        <p class="text-sm text-slate-500 mt-0.5">ابتدا متبرع را تعریف کنید و سپس روی نام هر متبرع کمک‌های او را به تومان، دلار یا دینار ثبت کنید</p>
      </div>
      <div class="flex flex-wrap gap-2 no-print">
        <UButton
          icon="i-lucide-user-plus"
          color="primary"
          label="افزودن متبرع جدید"
          @click="donorModalOpen = true"
        />
      </div>
    </div>

    <UCard class="no-print">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <UInput v-model="search" placeholder="جستجوی نام یا تلفن متبرع..." icon="i-lucide-search" class="max-w-sm w-full" />
        <UBadge color="neutral" variant="subtle" size="xs">
          {{ toPersianDigits(filteredDonors.length) }} متبرع
        </UBadge>
      </div>
    </UCard>

    <UCard>
      <div class="overflow-x-auto">
        <table class="w-full min-w-[680px] text-sm text-right">
          <thead class="border-b border-slate-200 dark:border-slate-800 text-slate-500 text-xs whitespace-nowrap">
            <tr>
              <th class="py-2.5 px-2">نام متبرع</th>
              <th class="py-2.5 px-2">تلفن</th>
              <th class="py-2.5 px-2">تعداد دفعات</th>
              <th class="py-2.5 px-2">جمع دلار</th>
              <th class="py-2.5 px-2">جمع دینار</th>
              <th class="py-2.5 px-2">جمع تومان</th>
              <th class="py-2.5 px-2 no-print">عملیات</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <tr v-if="pending">
              <td colspan="7" class="py-8 text-center text-slate-500">
                <UIcon name="i-lucide-loader-2" class="w-5 h-5 inline animate-spin ml-2" />
                در حال بارگذاری...
              </td>
            </tr>
            <tr v-else-if="!filteredDonors.length">
              <td colspan="7" class="py-8 text-center text-slate-500">متبرعی یافت نشد</td>
            </tr>
            <tr v-for="d in filteredDonors" :key="d.id" class="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
              <td class="py-2.5 px-2 font-bold">{{ d.name }}</td>
              <td class="py-2.5 px-2 text-xs text-slate-500" dir="ltr">{{ d.phone || '—' }}</td>
              <td class="py-2.5 px-2 tabular-nums">
                <UBadge color="neutral" variant="subtle">{{ toPersianDigits(d.stats.count) }} بار</UBadge>
              </td>
              <td class="py-2.5 px-2 font-semibold text-sky-600 tabular-nums">{{ formatMoney(d.stats.USD, 'USD') }}</td>
              <td class="py-2.5 px-2 font-semibold text-amber-600 tabular-nums">{{ formatMoney(d.stats.IQD, 'IQD') }}</td>
              <td class="py-2.5 px-2 font-semibold text-emerald-600 tabular-nums">{{ formatMoney(d.stats.IRR, 'IRR') }}</td>
              <td class="py-2.5 px-2 no-print">
                <div class="flex flex-wrap gap-1.5">
                  <UButton
                    v-if="!isEventLocked"
                    size="xs"
                    variant="soft"
                    color="primary"
                    icon="i-lucide-heart-plus"
                    label="ثبت کمک"
                    @click="openDonateModal(d)"
                  />
                  <UButton size="xs" variant="soft" color="neutral" label="سوابق" :loading="loadingHistoryId === d.id" @click="viewHistory(d.id)" />
                  <UButton size="xs" variant="outline" color="neutral" icon="i-lucide-pencil" title="ویرایش" @click="openEditDonor(d)" />
                  <UButton
                    v-if="isAdmin"
                    size="xs"
                    variant="ghost"
                    color="error"
                    icon="i-lucide-trash-2"
                    title="حذف متبرع"
                    @click="askDeleteDonor(d)"
                  />
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </UCard>

    <!-- Add Donor Modal -->
    <UModal v-model:open="donorModalOpen" title="افزودن متبرع جدید">
      <template #body>
        <form class="space-y-4" @submit.prevent="createDonor">
          <UFormField label="نام متبرع">
            <UInput v-model="newDonor.name" placeholder="مثلاً حاج احمد کریمی" class="w-full" required />
          </UFormField>
          <UFormField label="شماره تماس (اختیاری)">
            <UInput v-model="newDonor.phone" dir="ltr" class="w-full" />
          </UFormField>
          <UFormField label="یادداشت">
            <UTextarea v-model="newDonor.notes" class="w-full" />
          </UFormField>
          <div class="flex justify-end gap-2">
            <UButton color="neutral" variant="ghost" label="انصراف" @click="donorModalOpen = false" />
            <UButton type="submit" color="primary" :loading="saving" label="ثبت متبرع" />
          </div>
        </form>
      </template>
    </UModal>

    <!-- Record Donation Modal (For selected donor) -->
    <UModal v-model:open="donateModalOpen" :title="`ثبت کمک برای ${donateForm.personName}`">
      <template #body>
        <form class="space-y-4" @submit.prevent="submitDonation">
          <div class="grid grid-cols-2 gap-3">
            <UFormField label="ارز">
              <USelect
                v-model="donateForm.currency"
                :items="[
                  { label: 'دلار (USD)', value: 'USD' },
                  { label: 'دینار (IQD)', value: 'IQD' },
                  { label: 'تومان (IRR)', value: 'IRR' }
                ]"
                value-key="value"
                label-key="label"
                class="w-full"
              />
            </UFormField>
            <UFormField :label="`مبلغ (${CURRENCY_META[donateForm.currency].unit})`">
              <MoneyInput v-model="donateForm.amount" :currency="donateForm.currency" required />
            </UFormField>
          </div>
          <UFormField label="تاریخ شمسی">
            <JalaliDatePicker v-model="donateForm.jalaliDate" />
          </UFormField>
          <UFormField label="توضیحات">
            <UTextarea v-model="donateForm.description" class="w-full" />
          </UFormField>
          <div class="flex justify-end gap-2">
            <UButton color="neutral" variant="ghost" label="انصراف" @click="donateModalOpen = false" />
            <UButton type="submit" color="primary" :loading="saving" label="ثبت کمک" />
          </div>
        </form>
      </template>
    </UModal>

    <!-- Donor History Modal -->
    <UModal v-model:open="historyModalOpen" :title="`سوابق کمک‌های ${historyData?.donor?.name || ''}`">
      <template #body>
        <div v-if="!historyData?.history?.length" class="text-center py-6 text-slate-500 text-sm">
          کمکی در این مراسم ثبت نشده است.
        </div>
        <div v-else class="divide-y divide-slate-100 dark:divide-slate-800 max-h-96 overflow-y-auto">
          <div v-for="h in historyData.history" :key="h.id" class="py-2.5 flex justify-between items-center gap-2 text-sm">
            <div>
              <div class="text-xs text-slate-500">{{ getJalaliParts(h.occurredAt).fullFa }}</div>
              <div v-if="h.description" class="text-xs mt-0.5">{{ h.description }}</div>
            </div>
            <div class="flex items-center gap-1.5">
              <div class="font-bold text-emerald-600 tabular-nums ml-1">
                +{{ formatMoney(h.amount, h.currency) }}
              </div>
              <UButton
                size="xs"
                variant="ghost"
                color="neutral"
                icon="i-lucide-printer"
                title="چاپ رسید"
                @click="openDonationReceipt(h)"
              />
              <UButton
                v-if="isAdmin && !isEventLocked"
                size="xs"
                variant="ghost"
                color="error"
                icon="i-lucide-trash-2"
                title="حذف این کمک"
                @click="askDeleteDonation(h)"
              />
            </div>
          </div>
        </div>
      </template>
    </UModal>

    <!-- Edit Donor Modal -->
    <UModal v-model:open="editDonorOpen" title="ویرایش مشخصات متبرع">
      <template #body>
        <form class="space-y-4" @submit.prevent="saveEditDonor">
          <UFormField label="نام متبرع">
            <UInput v-model="editDonorForm.name" class="w-full" required />
          </UFormField>
          <UFormField label="شماره تماس">
            <UInput v-model="editDonorForm.phone" dir="ltr" class="w-full" />
          </UFormField>
          <UFormField label="یادداشت">
            <UTextarea v-model="editDonorForm.notes" class="w-full" />
          </UFormField>
          <div class="flex justify-end gap-2">
            <UButton color="neutral" variant="ghost" label="انصراف" @click="editDonorOpen = false" />
            <UButton type="submit" color="primary" :loading="saving" label="ذخیره تغییرات" />
          </div>
        </form>
      </template>
    </UModal>

    <!-- Confirm Delete Donor Modal -->
    <UModal v-model:open="confirmDeleteDonorOpen" title="تایید حذف متبرع">
      <template #body>
        <div class="space-y-4 text-sm">
          <UAlert
            color="error"
            variant="subtle"
            icon="i-lucide-alert-triangle"
            :title="`آیا از حذف «${donorToDelete?.name}» مطمئن هستید؟`"
            description="با حذف این متبرع، تمام کمک‌ها (تبرعات) ثبت‌شده به نام او نیز حذف شده و از موجودی صندوق کسر می‌شوند."
          />
          <div class="flex justify-end gap-2">
            <UButton color="neutral" variant="ghost" label="انصراف" @click="confirmDeleteDonorOpen = false" />
            <UButton color="error" :loading="deleting" label="بله، حذف شود" @click="confirmDeleteDonor" />
          </div>
        </div>
      </template>
    </UModal>

    <!-- Confirm Delete Donation Modal -->
    <UModal v-model:open="confirmDeleteTxOpen" title="تایید حذف تبرع">
      <template #body>
        <div class="space-y-4 text-sm">
          <UAlert
            color="error"
            variant="subtle"
            icon="i-lucide-alert-triangle"
            title="آیا از حذف این تبرع مطمئن هستید؟"
            :description="txToDelete ? `مبلغ ${formatMoney(txToDelete.amount, txToDelete.currency)} از سوابق متبرع و موجودی صندوق حذف خواهد شد.` : ''"
          />
          <div class="flex justify-end gap-2">
            <UButton color="neutral" variant="ghost" label="انصراف" @click="confirmDeleteTxOpen = false" />
            <UButton color="error" :loading="deleting" label="بله، حذف شود" @click="confirmDeleteDonation" />
          </div>
        </div>
      </template>
    </UModal>

    <ReceiptModal v-model:open="receiptOpen" :receipt="receiptData" />
  </div>
</template>

<script setup lang="ts">
import { CURRENCY_META, formatMoney, getJalaliParts, toPersianDigits, type CurrencyCode } from '~~/shared/utils/format'
import type { ReceiptData } from '~/components/ReceiptModal.vue'

const toast = useToast()
const { activeEventId, isAdmin, isEventLocked } = useAppContext()
const search = ref('')
const saving = ref(false)
const deleting = ref(false)

const { data: donors, pending, refresh } = await useFetch('/api/donors', {
  query: computed(() => ({ eventId: activeEventId.value })),
  watch: [activeEventId]
})

const filteredDonors = computed(() => {
  const list = donors.value ?? []
  const q = search.value.trim()
  if (!q) return list
  return list.filter((d) => d.name.includes(q) || (d.phone && d.phone.includes(q)))
})

const donorModalOpen = ref(false)
const newDonor = reactive({ name: '', phone: '', notes: '' })

async function createDonor() {
  saving.value = true
  try {
    await $fetch('/api/donors', { method: 'POST', body: newDonor })
    toast.add({ title: 'متبرع جدید ثبت شد؛ حالا می‌توانید روی نام او «ثبت کمک» را بزنید', color: 'success' })
    donorModalOpen.value = false
    newDonor.name = ''
    newDonor.phone = ''
    newDonor.notes = ''
    await refresh()
  } catch (err: unknown) {
    const e = err as { data?: { statusMessage?: string } }
    toast.add({ title: e?.data?.statusMessage || 'خطا', color: 'error' })
  } finally {
    saving.value = false
  }
}

const donateModalOpen = ref(false)
const nowParts = getJalaliParts(Date.now())
const donateForm = reactive({
  donorId: null as number | null,
  personName: '',
  currency: 'USD' as CurrencyCode,
  amount: 0,
  jalaliDate: nowParts.jalaliDate,
  description: ''
})

function openDonateModal(donor: { id: number; name: string }) {
  const parts = getJalaliParts(Date.now())
  donateForm.donorId = donor.id
  donateForm.personName = donor.name
  donateForm.amount = 0
  donateForm.jalaliDate = parts.jalaliDate
  donateForm.description = ''
  donateModalOpen.value = true
}

async function submitDonation() {
  saving.value = true
  try {
    await $fetch('/api/transactions', {
      method: 'POST',
      body: {
        eventId: activeEventId.value,
        currency: donateForm.currency,
        direction: 'in',
        category: 'donation',
        amount: donateForm.amount,
        personName: donateForm.personName,
        donorId: donateForm.donorId,
        jalaliDate: donateForm.jalaliDate,
        description: donateForm.description
      }
    })
    toast.add({ title: 'کمک با موفقیت ثبت شد', color: 'success' })
    donateModalOpen.value = false
    await refresh()
  } catch (err: unknown) {
    const e = err as { data?: { statusMessage?: string } }
    toast.add({ title: e?.data?.statusMessage || 'خطا در ثبت', color: 'error' })
  } finally {
    saving.value = false
  }
}

const historyModalOpen = ref(false)
const historyData = ref<{ donor: { id: number; name: string }; history: Array<{ id: number; occurredAt: number; amount: number; currency: CurrencyCode; description: string }> } | null>(null)

const loadingHistoryId = ref<number | null>(null)
async function viewHistory(id: number) {
  loadingHistoryId.value = id
  try {
    historyData.value = await $fetch(`/api/donors/${id}`, {
      query: { eventId: activeEventId.value }
    })
    historyModalOpen.value = true
  } finally {
    loadingHistoryId.value = null
  }
}

const editDonorOpen = ref(false)
const editDonorForm = reactive({ id: 0, name: '', phone: '', notes: '' })

function openEditDonor(d: { id: number; name: string; phone?: string | null; notes?: string | null }) {
  editDonorForm.id = d.id
  editDonorForm.name = d.name
  editDonorForm.phone = d.phone || ''
  editDonorForm.notes = d.notes || ''
  editDonorOpen.value = true
}

async function saveEditDonor() {
  saving.value = true
  try {
    await $fetch(`/api/donors/${editDonorForm.id}`, {
      method: 'PATCH',
      body: { name: editDonorForm.name, phone: editDonorForm.phone, notes: editDonorForm.notes }
    })
    toast.add({ title: 'اطلاعات متبرع ویرایش شد', color: 'success' })
    editDonorOpen.value = false
    await refresh()
  } catch (err: unknown) {
    const e = err as { data?: { statusMessage?: string } }
    toast.add({ title: e?.data?.statusMessage || 'خطا', color: 'error' })
  } finally {
    saving.value = false
  }
}

const confirmDeleteDonorOpen = ref(false)
const donorToDelete = ref<{ id: number; name: string } | null>(null)
function askDeleteDonor(d: { id: number; name: string }) {
  donorToDelete.value = d
  confirmDeleteDonorOpen.value = true
}
async function confirmDeleteDonor() {
  if (!donorToDelete.value) return
  deleting.value = true
  try {
    await $fetch(`/api/donors/${donorToDelete.value.id}`, { method: 'DELETE' })
    toast.add({ title: 'متبرع و سوابق او حذف شدند', color: 'success' })
    confirmDeleteDonorOpen.value = false
    await refresh()
  } catch (err: unknown) {
    const e = err as { data?: { statusMessage?: string } }
    toast.add({ title: e?.data?.statusMessage || 'خطا در حذف متبرع', color: 'error' })
  } finally {
    deleting.value = false
  }
}

const confirmDeleteTxOpen = ref(false)
const txToDelete = ref<{ id: number; amount: number; currency: CurrencyCode } | null>(null)
function askDeleteDonation(h: { id: number; amount: number; currency: CurrencyCode }) {
  txToDelete.value = h
  confirmDeleteTxOpen.value = true
}
async function confirmDeleteDonation() {
  if (!txToDelete.value) return
  deleting.value = true
  try {
    await $fetch(`/api/transactions/${txToDelete.value.id}`, { method: 'DELETE' })
    toast.add({ title: 'تبرع حذف شد', color: 'success' })
    confirmDeleteTxOpen.value = false
    if (historyData.value?.donor?.id) {
      await viewHistory(historyData.value.donor.id)
    }
    await refresh()
  } catch (err: unknown) {
    const e = err as { data?: { statusMessage?: string } }
    toast.add({ title: e?.data?.statusMessage || 'خطا در حذف تبرع', color: 'error' })
  } finally {
    deleting.value = false
  }
}

const receiptOpen = ref(false)
const receiptData = ref<ReceiptData | null>(null)

function openDonationReceipt(h: { amount: number; currency: CurrencyCode; occurredAt: number; description?: string | null }) {
  receiptData.value = {
    title: 'رسید تبرع نقدی',
    personName: historyData.value?.donor?.name || '',
    amount: h.amount,
    currency: h.currency,
    occurredAt: h.occurredAt,
    description: h.description
  }
  receiptOpen.value = true
}
</script>
