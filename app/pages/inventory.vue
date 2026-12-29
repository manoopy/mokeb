<template>
  <div class="space-y-5">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <div class="flex items-center gap-2">
          <h1 class="text-xl font-bold">خرید روزانه و انبار کالا</h1>
          <PageHelp hash="inventory" />
        </div>
        <p class="text-sm text-slate-500 mt-0.5">
          ثبت خرید روزانه (تعداد، فی، جمع کل و وضعیت پرداخت فاکتور) + ثبت مصرف پخت و موجودی مانده برای مراسم بعدی
        </p>
      </div>
      <div class="flex flex-wrap gap-2 no-print">
        <UButton
          v-if="!isEventLocked"
          to="/invoice"
          icon="i-lucide-file-spreadsheet"
          color="primary"
          label="ثبت خرید (فاکتور)"
        />
        <UButton
          v-if="!isEventLocked"
          icon="i-lucide-package-plus"
          color="neutral"
          variant="soft"
          label="ورود اهدایی / بدون فاکتور"
          @click="openMoveModal('in')"
        />
        <UButton
          v-if="!isEventLocked"
          icon="i-lucide-flame"
          color="warning"
          variant="soft"
          label="ثبت مصرف / پخت"
          @click="openMoveModal('out')"
        />
        <UButton
          icon="i-lucide-plus"
          color="neutral"
          variant="outline"
          label="تعریف کالای جدید"
          @click="itemModalOpen = true"
        />
      </div>
    </div>

    <!-- Inventory Stock Cards -->
    <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
      <UCard v-for="item in items ?? []" :key="item.id">
        <div class="flex items-center justify-between gap-1 mb-1">
          <div class="font-bold text-sm truncate">{{ item.name }}</div>
          <div class="flex items-center gap-0.5 no-print">
            <UButton
              size="xs"
              variant="ghost"
              color="neutral"
              icon="i-lucide-pencil"
              title="ویرایش کالا"
              @click="openEditItem(item)"
            />
            <UButton
              v-if="isAdmin && item.totalIn === 0 && item.totalOut === 0"
              size="xs"
              variant="ghost"
              color="error"
              icon="i-lucide-trash-2"
              title="حذف کالا"
              @click="askDeleteItem(item)"
            />
          </div>
        </div>
        <div class="text-xl font-extrabold tabular-nums" :class="item.remaining > 0 ? 'text-emerald-600' : 'text-slate-400'">
          {{ formatNumber(item.remaining) }}
          <span class="text-xs font-normal text-slate-500">{{ item.unit }}</span>
        </div>
        <div class="text-[11px] text-slate-500 mt-2 flex justify-between">
          <span>ورود: {{ formatNumber(item.totalIn) }}</span>
          <span>مصرف: {{ formatNumber(item.totalOut) }}</span>
        </div>
      </UCard>
    </div>

    <!-- Movements Table -->
    <UCard>
      <template #header>
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 class="font-bold">گردش خریدها و مصرف انبار</h2>
          <USelect
            v-model="filterType"
            :items="[
              { label: 'همه', value: 'all' },
              { label: 'ورود / خرید روزانه', value: 'in' },
              { label: 'خروج / مصرف پخت', value: 'out' }
            ]"
            value-key="value"
            label-key="label"
            size="sm"
            class="w-48 no-print"
          />
        </div>
      </template>

      <div class="overflow-x-auto">
        <table class="w-full min-w-[720px] text-sm text-right">
          <thead class="border-b border-slate-200 dark:border-slate-800 text-slate-500 text-xs whitespace-nowrap">
            <tr>
              <th class="py-2.5 px-2">تاریخ و ساعت</th>
              <th class="py-2.5 px-2">نوع</th>
              <th class="py-2.5 px-2">کالا</th>
              <th class="py-2.5 px-2">مقدار</th>
              <th class="py-2.5 px-2">فروشنده</th>
              <th class="py-2.5 px-2">جمع فاکتور</th>
              <th class="py-2.5 px-2">وضعیت پرداخت</th>
              <th class="py-2.5 px-2">توضیحات</th>
              <th v-if="isAdmin && !isEventLocked" class="py-2.5 px-2 no-print">عملیات</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <tr v-if="pendingMovements">
              <td colspan="8" class="py-8 text-center text-slate-500">
                <UIcon name="i-lucide-loader-2" class="w-5 h-5 inline animate-spin ml-2" />
                در حال بارگذاری...
              </td>
            </tr>
            <tr v-else-if="!movements?.length">
              <td colspan="8" class="py-8 text-center text-slate-500">گردشی ثبت نشده است</td>
            </tr>
            <tr v-for="m in movements ?? []" :key="m.id" class="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
              <td class="py-2.5 px-2 text-xs whitespace-nowrap">{{ getJalaliParts(m.occurredAt).fullFa }}</td>
              <td class="py-2.5 px-2">
                <UBadge :color="m.type === 'in' ? 'success' : 'warning'" variant="soft" size="xs">
                  {{ m.type === 'in' ? 'ورود / خرید' : 'مصرف / پخت' }}
                </UBadge>
              </td>
              <td class="py-2.5 px-2 font-bold">{{ m.itemName }}</td>
              <td class="py-2.5 px-2 tabular-nums font-semibold">
                {{ formatNumber(m.quantity) }} {{ m.itemUnit }}
              </td>
              <td class="py-2.5 px-2 text-xs">{{ m.vendorName || '—' }}</td>
              <td class="py-2.5 px-2 tabular-nums">
                <span v-if="m.totalPrice && m.currency">{{ formatMoney(m.totalPrice, m.currency) }}</span>
                <span v-else class="text-slate-400">—</span>
              </td>
              <td class="py-2.5 px-2">
                <UBadge v-if="m.paymentStatus === 'paid'" color="success" variant="subtle" size="xs">پرداخت‌شده</UBadge>
                <UBadge v-else-if="m.paymentStatus === 'unpaid'" color="error" variant="subtle" size="xs">نسیه / پرداخت‌نشده</UBadge>
                <UBadge v-else-if="m.paymentStatus === 'partial'" color="warning" variant="subtle" size="xs">علی‌الحساب / جزئی</UBadge>
                <span v-else class="text-xs text-slate-400">—</span>
              </td>
              <td class="py-2.5 px-2 text-xs text-slate-500">{{ m.description || '—' }}</td>
              <td v-if="isAdmin && !isEventLocked" class="py-2.5 px-2 no-print">
                <UButton
                  v-if="m.invoiceId"
                  to="/invoice"
                  size="xs"
                  variant="soft"
                  color="neutral"
                  icon="i-lucide-file-spreadsheet"
                  :label="`فاکتور #${toPersianDigits(m.invoiceId)}`"
                />
                <UButton
                  v-else
                  size="xs"
                  variant="ghost"
                  color="error"
                  icon="i-lucide-trash-2"
                  title="حذف ردیف"
                  @click="askDeleteMovement(m)"
                />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </UCard>

    <!-- Add Inventory Item Modal -->
    <UModal v-model:open="itemModalOpen" title="تعریف کالای جدید در انبار">
      <template #body>
        <form class="space-y-4" @submit.prevent="createItem">
          <UFormField label="نام کالا (مثلاً چای، عدس، گوشت)">
            <UInput v-model="newItem.name" class="w-full" required />
          </UFormField>
          <UFormField label="واحد اندازه‌گیری">
            <USelect
              v-model="newItem.unit"
              :items="['کیلوگرم', 'لیتر', 'بسته', 'کیسه', 'عدد', 'کارتن']"
              class="w-full"
            />
          </UFormField>
          <div class="flex justify-end gap-2">
            <UButton color="neutral" variant="ghost" label="انصراف" @click="itemModalOpen = false" />
            <UButton type="submit" color="primary" :loading="saving" label="ثبت کالا" />
          </div>
        </form>
      </template>
    </UModal>

    <!-- Record Movement Modal (Gift/Misc In OR Cooking Out) -->
    <UModal v-model:open="moveModalOpen" :title="moveForm.type === 'in' ? 'ورود کالای اهدایی / بدون فاکتور' : 'ثبت مصرف روزانه / پخت'">
      <template #body>
        <form class="space-y-4" @submit.prevent="submitMove">
          <UFormField label="انتخاب کالا">
            <USelect
              v-model="moveForm.itemId"
              :items="(items ?? []).map((i) => ({ label: `${i.name} (موجودی: ${i.remaining} ${i.unit})`, value: i.id }))"
              value-key="value"
              label-key="label"
              class="w-full"
            />
          </UFormField>

          <UFormField label="مقدار / تعداد">
            <UInput v-model.number="moveForm.quantity" type="number" step="0.1" min="0.1" class="w-full" required />
          </UFormField>

          <UFormField v-if="moveForm.type === 'in'" label="اهداکننده / منبع (اختیاری)">
            <UInput v-model="moveForm.vendorName" placeholder="مثلاً اهدایی خیرین" class="w-full" />
          </UFormField>

          <UFormField label="تاریخ شمسی">
            <JalaliDatePicker v-model="moveForm.jalaliDate" />
          </UFormField>

          <UFormField label="توضیحات">
            <UTextarea v-model="moveForm.description" class="w-full" />
          </UFormField>

          <div class="flex justify-end gap-2">
            <UButton color="neutral" variant="ghost" label="انصراف" @click="moveModalOpen = false" />
            <UButton type="submit" color="primary" :loading="saving" label="ثبت" />
          </div>
        </form>
      </template>
    </UModal>

    <!-- Confirm Delete Movement Modal -->
    <UModal v-model:open="confirmDeleteMoveOpen" title="تایید حذف گردش انبار">
      <template #body>
        <div class="space-y-4 text-sm">
          <UAlert
            color="error"
            variant="subtle"
            icon="i-lucide-alert-triangle"
            title="آیا از حذف این ردیف انبار مطمئن هستید؟"
            :description="moveToDelete ? `${moveToDelete.itemName} (${formatNumber(moveToDelete.quantity)} ${moveToDelete.itemUnit})` : ''"
          />
          <div class="flex justify-end gap-2">
            <UButton color="neutral" variant="ghost" label="انصراف" @click="confirmDeleteMoveOpen = false" />
            <UButton color="error" :loading="deleting" label="بله، حذف شود" @click="confirmDeleteMovement" />
          </div>
        </div>
      </template>
    </UModal>

    <!-- Edit Inventory Item Modal -->
    <UModal v-model:open="editItemOpen" title="ویرایش کالا">
      <template #body>
        <form class="space-y-4" @submit.prevent="saveEditItem">
          <UFormField label="نام کالا">
            <UInput v-model="editItemForm.name" class="w-full" required />
          </UFormField>
          <UFormField label="واحد اندازه‌گیری">
            <USelect
              v-model="editItemForm.unit"
              :items="['کیلوگرم', 'لیتر', 'بسته', 'کیسه', 'عدد', 'کارتن']"
              class="w-full"
            />
          </UFormField>
          <div class="flex justify-end gap-2">
            <UButton color="neutral" variant="ghost" label="انصراف" @click="editItemOpen = false" />
            <UButton type="submit" color="primary" :loading="saving" label="ذخیره تغییرات" />
          </div>
        </form>
      </template>
    </UModal>

    <!-- Multi-item Daily Purchase Invoice Modal -->
    <UModal v-model:open="invoiceModalOpen" title="ثبت فاکتور خرید چندقلمی">
      <template #body>
        <form class="space-y-4" @submit.prevent="submitInvoice">
          <div class="space-y-2">
            <div class="flex items-center justify-between">
              <span class="text-xs font-semibold text-slate-500">اقلام فاکتور</span>
              <UButton size="xs" variant="soft" color="primary" icon="i-lucide-plus" label="افزودن ردیف" @click="addInvoiceLine" />
            </div>
            <div v-for="(line, idx) in invoiceForm.items" :key="idx" class="grid grid-cols-12 gap-2 items-center">
              <div class="col-span-5">
                <USelect
                  v-model="line.itemId"
                  :items="(items ?? []).map((i) => ({ label: `${i.name} (${i.unit})`, value: i.id }))"
                  value-key="value"
                  label-key="label"
                  size="sm"
                  class="w-full"
                />
              </div>
              <div class="col-span-3">
                <UInput v-model.number="line.quantity" type="number" step="0.1" min="0.1" size="sm" placeholder="مقدار" required />
              </div>
              <div class="col-span-3">
                <UInput v-model.number="line.lineTotal" type="number" min="0" size="sm" placeholder="مبلغ" />
              </div>
              <div class="col-span-1 text-left">
                <UButton
                  v-if="invoiceForm.items.length > 1"
                  icon="i-lucide-x"
                  size="xs"
                  color="error"
                  variant="ghost"
                  @click="invoiceForm.items.splice(idx, 1)"
                />
              </div>
            </div>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <UFormField label="ارز فاکتور">
              <USelect
                v-model="invoiceForm.currency"
                :items="[
                  { label: 'تومان (IRR)', value: 'IRR' },
                  { label: 'دینار (IQD)', value: 'IQD' },
                  { label: 'دلار (USD)', value: 'USD' }
                ]"
                value-key="value"
                label-key="label"
                class="w-full"
              />
            </UFormField>
            <UFormField label="جمع کل فاکتور (اختیاری اگر ردیف‌ها پر شده)">
              <MoneyInput v-model="invoiceForm.totalPrice" :currency="invoiceForm.currency" />
            </UFormField>
          </div>

          <UFormField label="نام فروشنده / مغازه">
            <UInput v-model="invoiceForm.vendorName" placeholder="مثلاً میوه‌فروشی مرکزی" class="w-full" />
          </UFormField>

          <UFormField label="وضعیت پرداخت فاکتور">
            <USelect
              v-model="invoiceForm.paymentStatus"
              :items="[
                { label: 'نقدی / کامل پرداخت شد', value: 'paid' },
                { label: 'پرداخت‌نشده (ثبت در بدهی / فاکتور نسیه)', value: 'unpaid' },
                { label: 'پرداخت جزئی / علی‌الحساب', value: 'partial' }
              ]"
              value-key="value"
              label-key="label"
              class="w-full"
            />
          </UFormField>

          <UFormField v-if="invoiceForm.paymentStatus === 'partial'" label="مبلغ پرداخت‌شده الان">
            <MoneyInput v-model="invoiceForm.paidNow" :currency="invoiceForm.currency" />
          </UFormField>

          <UFormField label="تاریخ شمسی">
            <JalaliDatePicker v-model="invoiceForm.jalaliDate" />
          </UFormField>

          <div class="flex justify-end gap-2">
            <UButton color="neutral" variant="ghost" label="انصراف" @click="invoiceModalOpen = false" />
            <UButton type="submit" color="primary" :loading="saving" label="ثبت فاکتور" />
          </div>
        </form>
      </template>
    </UModal>
    <!-- Confirm Delete Item Modal -->
    <UModal v-model:open="confirmDeleteItemOpen" title="تایید حذف کالا">
      <template #body>
        <div class="space-y-4 text-sm">
          <UAlert
            color="error"
            variant="subtle"
            icon="i-lucide-alert-triangle"
            :title="`آیا از حذف کالای «${itemToDelete?.name}» مطمئن هستید؟`"
            description="این کالا از لیست انبار حذف خواهد شد."
          />
          <div class="flex justify-end gap-2">
            <UButton color="neutral" variant="ghost" label="انصراف" @click="confirmDeleteItemOpen = false" />
            <UButton color="error" :loading="deleting" label="بله، حذف شود" @click="confirmDeleteItem" />
          </div>
        </div>
      </template>
    </UModal>
  </div>
</template>

<script setup lang="ts">
import { formatMoney, formatNumber, getJalaliParts, toPersianDigits, type CurrencyCode } from '~~/shared/utils/format'

const toast = useToast()
const { activeEventId, isAdmin, isEventLocked } = useAppContext()
const filterType = ref<'all' | 'in' | 'out'>('all')
const saving = ref(false)

const { data: items, refresh: refreshItems } = await useFetch('/api/inventory/items', {
  query: computed(() => ({ eventId: activeEventId.value })),
  watch: [activeEventId]
})

const { data: movements, pending: pendingMovements, refresh: refreshMovements } = await useFetch('/api/inventory/movements', {
  query: computed(() => ({
    eventId: activeEventId.value,
    type: filterType.value === 'all' ? undefined : filterType.value
  })),
  watch: [activeEventId, filterType]
})

const itemModalOpen = ref(false)
const newItem = reactive({ name: '', unit: 'کیلوگرم' })

async function createItem() {
  saving.value = true
  try {
    await $fetch('/api/inventory/items', { method: 'POST', body: newItem })
    toast.add({ title: 'کالای جدید اضافه شد', color: 'success' })
    itemModalOpen.value = false
    newItem.name = ''
    await refreshItems()
  } catch (err: unknown) {
    const e = err as { data?: { statusMessage?: string } }
    toast.add({ title: e?.data?.statusMessage || 'خطا', color: 'error' })
  } finally {
    saving.value = false
  }
}

const moveModalOpen = ref(false)
const nowParts = getJalaliParts(Date.now())
const moveForm = reactive({
  itemId: 1,
  type: 'in' as 'in' | 'out',
  quantity: 1,
  currency: 'IRR' as CurrencyCode,
  totalPrice: 0,
  vendorName: '',
  paymentStatus: 'paid' as 'paid' | 'unpaid' | 'partial' | 'none',
  paidNow: 0,
  jalaliDate: nowParts.jalaliDate,
  timeStr: nowParts.timeStr,
  description: ''
})

function openMoveModal(type: 'in' | 'out') {
  const p = getJalaliParts(Date.now())
  moveForm.type = type
  moveForm.itemId = items.value?.[0]?.id ?? 1
  moveForm.quantity = 1
  moveForm.totalPrice = 0
  moveForm.vendorName = ''
  moveForm.paymentStatus = type === 'in' ? 'paid' : 'none'
  moveForm.paidNow = 0
  moveForm.jalaliDate = p.jalaliDate
  moveForm.timeStr = p.timeStr
  moveForm.description = ''
  moveModalOpen.value = true
}

async function submitMove() {
  saving.value = true
  try {
    await $fetch('/api/inventory/movements', {
      method: 'POST',
      body: {
        eventId: activeEventId.value,
        ...moveForm,
        paymentStatus: moveForm.type === 'in' && (!moveForm.totalPrice || moveForm.totalPrice <= 0) ? 'none' : moveForm.paymentStatus
      }
    })
    toast.add({ title: 'ثبت انبار انجام شد', color: 'success' })
    moveModalOpen.value = false
    await Promise.all([refreshItems(), refreshMovements()])
  } catch (err: unknown) {
    const e = err as { data?: { statusMessage?: string } }
    toast.add({ title: e?.data?.statusMessage || 'خطا در ثبت', color: 'error' })
  } finally {
    saving.value = false
  }
}

const editItemOpen = ref(false)
const editItemForm = reactive({ id: 0, name: '', unit: 'کیلوگرم' })

function openEditItem(item: { id: number; name: string; unit: string }) {
  editItemForm.id = item.id
  editItemForm.name = item.name
  editItemForm.unit = item.unit
  editItemOpen.value = true
}

async function saveEditItem() {
  saving.value = true
  try {
    await $fetch(`/api/inventory/items/${editItemForm.id}`, {
      method: 'PATCH',
      body: { name: editItemForm.name, unit: editItemForm.unit }
    })
    toast.add({ title: 'کالا ویرایش شد', color: 'success' })
    editItemOpen.value = false
    await Promise.all([refreshItems(), refreshMovements()])
  } catch (err: unknown) {
    const e = err as { data?: { statusMessage?: string } }
    toast.add({ title: e?.data?.statusMessage || 'خطا در ویرایش', color: 'error' })
  } finally {
    saving.value = false
  }
}

const invoiceModalOpen = ref(false)
const invoiceForm = reactive({
  vendorName: '',
  currency: 'IRR' as CurrencyCode,
  paymentStatus: 'paid' as 'paid' | 'unpaid' | 'partial',
  paidNow: 0,
  totalPrice: 0,
  jalaliDate: nowParts.jalaliDate,
  timeStr: nowParts.timeStr,
  items: [{ itemId: 1, quantity: 1, lineTotal: 0 }]
})

function openInvoiceModal() {
  const p = getJalaliParts(Date.now())
  const firstId = items.value?.[0]?.id ?? 1
  invoiceForm.vendorName = ''
  invoiceForm.totalPrice = 0
  invoiceForm.paidNow = 0
  invoiceForm.paymentStatus = 'paid'
  invoiceForm.jalaliDate = p.jalaliDate
  invoiceForm.timeStr = p.timeStr
  invoiceForm.items = [{ itemId: firstId, quantity: 1, lineTotal: 0 }]
  invoiceModalOpen.value = true
}

function addInvoiceLine() {
  const firstId = items.value?.[0]?.id ?? 1
  invoiceForm.items.push({ itemId: firstId, quantity: 1, lineTotal: 0 })
}

async function submitInvoice() {
  saving.value = true
  try {
    await $fetch('/api/inventory/invoice', {
      method: 'POST',
      body: {
        eventId: activeEventId.value,
        ...invoiceForm
      }
    })
    toast.add({ title: 'فاکتور چندقلمی ثبت شد', color: 'success' })
    invoiceModalOpen.value = false
    await Promise.all([refreshItems(), refreshMovements()])
  } catch (err: unknown) {
    const e = err as { data?: { statusMessage?: string } }
    toast.add({ title: e?.data?.statusMessage || 'خطا در ثبت فاکتور', color: 'error' })
  } finally {
    saving.value = false
  }
}

const confirmDeleteItemOpen = ref(false)
const itemToDelete = ref<{ id: number; name: string } | null>(null)

function askDeleteItem(item: { id: number; name: string }) {
  itemToDelete.value = item
  confirmDeleteItemOpen.value = true
}

async function confirmDeleteItem() {
  if (!itemToDelete.value) return
  deleting.value = true
  try {
    await $fetch(`/api/inventory/items/${itemToDelete.value.id}`, { method: 'DELETE' })
    toast.add({ title: 'کالا حذف شد', color: 'success' })
    confirmDeleteItemOpen.value = false
    await refreshItems()
  } catch (err: unknown) {
    const e = err as { data?: { statusMessage?: string } }
    toast.add({ title: e?.data?.statusMessage || 'خطا در حذف کالا', color: 'error' })
  } finally {
    deleting.value = false
  }
}

const confirmDeleteMoveOpen = ref(false)
const deleting = ref(false)
const moveToDelete = ref<{ id: number; itemName: string; quantity: number; itemUnit: string } | null>(null)

function askDeleteMovement(m: { id: number; itemName: string; quantity: number; itemUnit: string }) {
  moveToDelete.value = m
  confirmDeleteMoveOpen.value = true
}

async function confirmDeleteMovement() {
  if (!moveToDelete.value) return
  deleting.value = true
  try {
    await $fetch(`/api/inventory/movements/${moveToDelete.value.id}`, { method: 'DELETE' })
    toast.add({ title: 'گردش انبار حذف شد', color: 'success' })
    confirmDeleteMoveOpen.value = false
    await Promise.all([refreshItems(), refreshMovements()])
  } catch (err: unknown) {
    const e = err as { data?: { statusMessage?: string } }
    toast.add({ title: e?.data?.statusMessage || 'خطا در حذف', color: 'error' })
  } finally {
    deleting.value = false
  }
}
</script>
