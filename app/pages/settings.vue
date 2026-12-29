<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-xl font-bold">
          تنظیمات موکب، مراسم‌ها، کاربران و پشتیبان‌گیری
        </h1>
        <p class="text-sm text-slate-500 mt-0.5">
          مدیریت نام و لوگوی موکب، تم ظاهری، باز کردن مراسم سال جدید و قفل کردن
          حساب‌های گذشته
        </p>
      </div>
      <PageHelp hash="settings" />
    </div>

    <!-- Theme & Appearance Config (Available to all users) -->
    <UCard>
      <template #header>
        <h2 class="font-bold">تنظیمات ظاهری، تم روشن/تاریک و پالت رنگی</h2>
      </template>
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        <div>
          <div class="text-xs font-semibold text-slate-500 mb-2">
            حالت نمایش
          </div>
          <div class="flex flex-wrap gap-1.5">
            <UButton
              size="xs"
              :color="colorMode.preference === 'light' ? 'primary' : 'neutral'"
              :variant="colorMode.preference === 'light' ? 'solid' : 'outline'"
              icon="i-lucide-sun"
              label="روشن"
              @click="colorMode.preference = 'light'"
            />
            <UButton
              size="xs"
              :color="colorMode.preference === 'dark' ? 'primary' : 'neutral'"
              :variant="colorMode.preference === 'dark' ? 'solid' : 'outline'"
              icon="i-lucide-moon"
              label="تاریک"
              @click="colorMode.preference = 'dark'"
            />
            <UButton
              size="xs"
              :color="colorMode.preference === 'system' ? 'primary' : 'neutral'"
              :variant="colorMode.preference === 'system' ? 'solid' : 'outline'"
              icon="i-lucide-monitor"
              label="سیستم"
              @click="colorMode.preference = 'system'"
            />
          </div>
        </div>

        <div>
          <div class="text-xs font-semibold text-slate-500 mb-2">
            رنگ اصلی (Primary)
          </div>
          <div class="flex flex-wrap gap-1.5">
            <button
              v-for="c in PRIMARY_COLORS"
              :key="c.value"
              type="button"
              :title="c.label"
              class="w-7 h-7 rounded-full border-2 flex items-center justify-center transition-transform hover:scale-110"
              :class="
                appConfig.ui?.colors?.primary === c.value
                  ? 'border-slate-900 dark:border-white scale-110'
                  : 'border-transparent'
              "
              :style="{ backgroundColor: c.hex }"
              @click="applyTheme({ primary: c.value })"
            >
              <UIcon
                v-if="appConfig.ui?.colors?.primary === c.value"
                name="i-lucide-check"
                class="w-3.5 h-3.5 text-white"
              />
            </button>
          </div>
        </div>

        <div>
          <div class="text-xs font-semibold text-slate-500 mb-2">
            رنگ خنثی (Neutral)
          </div>
          <div class="flex flex-wrap gap-1.5">
            <button
              v-for="n in NEUTRAL_COLORS"
              :key="n.value"
              type="button"
              :title="n.label"
              class="w-7 h-7 rounded-full border-2 flex items-center justify-center transition-transform hover:scale-110"
              :class="
                appConfig.ui?.colors?.neutral === n.value
                  ? 'border-slate-900 dark:border-white scale-110'
                  : 'border-transparent'
              "
              :style="{ backgroundColor: n.hex }"
              @click="applyTheme({ neutral: n.value })"
            >
              <UIcon
                v-if="appConfig.ui?.colors?.neutral === n.value"
                name="i-lucide-check"
                class="w-3.5 h-3.5 text-white"
              />
            </button>
          </div>
        </div>

        <div>
          <div class="text-xs font-semibold text-slate-500 mb-2">
            گردی گوشه‌ها (Border Radius)
          </div>
          <div class="flex flex-wrap gap-1.5">
            <UButton
              v-for="r in RADIUS_OPTIONS"
              :key="r.value"
              size="xs"
              :color="radius === r.value ? 'primary' : 'neutral'"
              :variant="radius === r.value ? 'solid' : 'outline'"
              :label="r.label"
              @click="applyTheme({ radius: r.value })"
            />
          </div>
        </div>
      </div>
    </UCard>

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
        <UFormField label="لوگوی موکب (حداکثر ۲۰۰ کیلوبایت)">
          <div class="flex items-center gap-4">
            <img
              v-if="logoDataUrl"
              :src="logoDataUrl"
              class="w-16 h-16 rounded-xl object-cover border border-slate-200"
            />
            <input
              type="file"
              accept="image/*"
              class="text-xs"
              @change="onLogoSelect"
            />
            <UButton
              v-if="logoDataUrl"
              size="xs"
              color="error"
              variant="ghost"
              label="حذف لوگو"
              @click="logoDataUrl = null"
            />
          </div>
          <p class="text-[11px] text-slate-400 mt-1">
            برای سبک ماندن دیتابیس، تصویر لوگو باید زیر ۲۰۰ کیلوبایت باشد.
          </p>
        </UFormField>
        <UButton
          type="submit"
          color="primary"
          :loading="saving"
          label="ذخیره نام و لوگو"
        />
      </form>
    </UCard>

    <!-- Users Management (Admin Only) -->
    <UCard v-if="isAdmin">
      <template #header>
        <div class="flex items-center justify-between">
          <h2 class="font-bold">کاربران سیستم (مدیر و کاربر محدود)</h2>
          <UButton
            size="sm"
            icon="i-lucide-user-plus"
            color="neutral"
            variant="outline"
            label="کاربر جدید"
            @click="userModalOpen = true"
          />
        </div>
      </template>
      <div class="divide-y divide-slate-100 dark:divide-slate-800">
        <div
          v-for="u in usersList ?? []"
          :key="u.id"
          class="py-2.5 flex items-center justify-between text-sm"
        >
          <div>
            <span class="font-bold">{{ u.displayName }}</span>
            <span class="text-xs text-slate-500 mr-2">(@{{ u.username }})</span>
            <UBadge
              :color="u.role === 'admin' ? 'primary' : 'neutral'"
              variant="subtle"
              size="xs"
              class="mr-2"
            >
              {{ u.role === "admin" ? "مدیر" : "کاربر محدود" }}
            </UBadge>
          </div>
          <div class="flex items-center gap-2">
            <UBadge
              :color="u.isActive ? 'success' : 'error'"
              variant="soft"
              size="xs"
            >
              {{ u.isActive ? "فعال" : "غیرفعال" }}
            </UBadge>
            <UButton
              size="xs"
              variant="ghost"
              color="neutral"
              icon="i-lucide-key-round"
              label="تغییر رمز / ویرایش"
              @click="openEditUser(u)"
            />
          </div>
        </div>
      </div>
    </UCard>

    <!-- Backup (Admin Only) -->
    <UCard v-if="isAdmin">
      <template #header>
        <h2 class="font-bold">پشتیبان‌گیری از کل اطلاعات (Backup)</h2>
      </template>
      <p class="text-sm text-slate-500 mb-3">
        تمام حساب‌ها، تراکنش‌ها، متبرعین و انبار در دیتابیس ابری/محلی ذخیره
        می‌شوند. پیشنهاد می‌شود در پایان هر هفته یا پایان هر مراسم یک نسخه
        پشتیبان JSON دانلود کنید.
      </p>
      <div class="flex flex-wrap items-center gap-3">
        <UButton
          icon="i-lucide-database-backup"
          color="primary"
          variant="soft"
          label="دانلود فایل پشتیبان اطلاعات (.json)"
          @click="downloadBackup"
        />
        <label
          class="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          <UIcon name="i-lucide-upload" class="w-4 h-4" />
          <span>{{
            restoring ? "در حال بازگردانی..." : "بازگردانی از فایل بکاپ (.json)"
          }}</span>
          <input
            type="file"
            accept="application/json,.json"
            class="hidden"
            :disabled="restoring"
            @change="onRestoreFile"
          />
        </label>
      </div>
    </UCard>

    <!-- Audit Logs (Admin Only) -->
    <UCard v-if="isAdmin">
      <template #header>
        <div class="flex items-center justify-between">
          <h2 class="font-bold">تاریخچه فعالیت‌ها و تغییرات (Audit Log)</h2>
          <UButton
            size="xs"
            variant="ghost"
            color="neutral"
            icon="i-lucide-refresh-cw"
            label="بروزرسانی"
            @click="() => refreshAudit()"
          />
        </div>
      </template>
      <div
        v-if="!auditList?.length"
        class="text-center py-6 text-sm text-slate-500"
      >
        فعالیتی ثبت نشده است.
      </div>
      <div
        v-else
        class="divide-y divide-slate-100 dark:divide-slate-800 max-h-80 overflow-y-auto text-xs"
      >
        <div
          v-for="log in auditList"
          :key="log.id"
          class="py-2 flex flex-wrap items-center justify-between gap-2"
        >
          <div>
            <strong class="text-slate-800 dark:text-slate-200"
              >{{ log.userName || "سیستم" }}:</strong
            >
            <span class="mr-1 text-slate-600 dark:text-slate-400">{{
              log.details
            }}</span>
          </div>
          <span class="text-slate-400 whitespace-nowrap">{{
            getJalaliParts(log.createdAt).fullFa
          }}</span>
        </div>
      </div>
    </UCard>

    <!-- Create Event Modal -->
    <UModal v-model:open="eventModalOpen" title="ایجاد مراسم / سال جدید">
      <template #body>
        <form class="space-y-4" @submit.prevent="createEvent">
          <UFormField label="نام مراسم (مثلاً اربعین ۱۴۰۵ یا عید غدیر ۱۴۰۵)">
            <UInput v-model="newEvent.name" class="w-full" required />
          </UFormField>
          <UFormField label="سال">
            <UInput
              v-model="newEvent.year"
              placeholder="مثلاً ۱۴۰۵"
              class="w-full"
              required
            />
          </UFormField>
          <UFormField label="انتقال مانده کالاهای انبار از مراسم قبلی">
            <USelect
              v-model="newEvent.carryOverFromEventId"
              :items="[
                { label: 'بدون انتقال انبار', value: 0 },
                ...events.map((e) => ({
                  label: `انتقال مانده از ${e.name} (${e.year})`,
                  value: e.id,
                })),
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
            <UButton
              color="neutral"
              variant="ghost"
              label="انصراف"
              @click="eventModalOpen = false"
            />
            <UButton
              type="submit"
              color="primary"
              :loading="saving"
              label="ایجاد مراسم"
            />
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
            <UInput
              v-model="newUser.username"
              dir="ltr"
              class="w-full"
              required
            />
          </UFormField>
          <UFormField label="رمز عبور (حداقل ۴ کاراکتر)">
            <UInput
              v-model="newUser.password"
              type="password"
              dir="ltr"
              class="w-full"
              required
            />
          </UFormField>
          <UFormField label="نقش دسترسی">
            <USelect
              v-model="newUser.role"
              :items="[
                {
                  label: 'کاربر محدود (ثبت روزانه بدون تغییر حساب‌های قفل‌شده)',
                  value: 'operator',
                },
                { label: 'مدیر کل (دسترسی کامل)', value: 'admin' },
              ]"
              value-key="value"
              label-key="label"
              class="w-full"
            />
          </UFormField>
          <div class="flex justify-end gap-2">
            <UButton
              color="neutral"
              variant="ghost"
              label="انصراف"
              @click="userModalOpen = false"
            />
            <UButton
              type="submit"
              color="primary"
              :loading="saving"
              label="ایجاد کاربر"
            />
          </div>
        </form>
      </template>
    </UModal>

    <!-- Edit User / Change Password Modal -->
    <UModal
      v-model:open="editUserModalOpen"
      :title="`ویرایش کاربر: ${editUserForm.username}`"
    >
      <template #body>
        <form class="space-y-4" @submit.prevent="updateUser">
          <UFormField label="نام نمایشی">
            <UInput
              v-model="editUserForm.displayName"
              class="w-full"
              required
            />
          </UFormField>
          <UFormField label="رمز عبور جدید (در صورت عدم تغییر خالی بگذارید)">
            <UInput
              v-model="editUserForm.password"
              type="password"
              dir="ltr"
              placeholder="حداقل ۴ کاراکتر"
              class="w-full"
            />
          </UFormField>
          <UFormField label="وضعیت حساب">
            <USelect
              v-model="editUserForm.isActive"
              :items="[
                { label: 'فعال', value: true },
                { label: 'غیرفعال', value: false },
              ]"
              value-key="value"
              label-key="label"
              class="w-full"
            />
          </UFormField>
          <div class="flex justify-end gap-2">
            <UButton
              color="neutral"
              variant="ghost"
              label="انصراف"
              @click="editUserModalOpen = false"
            />
            <UButton
              type="submit"
              color="primary"
              :loading="saving"
              label="ذخیره تغییرات"
            />
          </div>
        </form>
      </template>
    </UModal>
    <!-- Confirm Restore Backup Modal -->
    <UModal v-model:open="confirmRestoreOpen" title="تایید بازگردانی بکاپ">
      <template #body>
        <div class="space-y-4 text-sm">
          <UAlert
            color="warning"
            variant="subtle"
            icon="i-lucide-alert-triangle"
            title="هشدار بازگردانی اطلاعات"
            description="با بازگردانی فایل بکاپ، تمام اطلاعات فعلی سامانه جایگزین اطلاعات داخل فایل بکاپ می‌شود. آیا ادامه می‌دهید؟"
          />
          <div class="flex justify-end gap-2">
            <UButton
              color="neutral"
              variant="ghost"
              label="انصراف"
              @click="cancelRestore"
            />
            <UButton
              color="warning"
              :loading="restoring"
              label="بله، بازگردانی شود"
              @click="confirmRestore"
            />
          </div>
        </div>
      </template>
    </UModal>
  </div>
</template>

<script setup lang="ts">
import type { MokebEvent } from "~/composables/useAppContext";
import {
  PRIMARY_COLORS,
  NEUTRAL_COLORS,
  RADIUS_OPTIONS,
} from "~/composables/useThemeConfig";
import { getJalaliParts } from "~~/shared/utils/format";

const toast = useToast();
const {
  settings,
  events,
  activeEventId,
  isAdmin,
  refreshBootstrap,
  switchEvent,
} = useAppContext();
const { appConfig, colorMode, radius, applyTheme } = useThemeConfig();

const saving = ref(false);
const mokebName = ref(settings.value?.mokebName ?? "");
const logoDataUrl = ref<string | null>(settings.value?.logoDataUrl ?? null);

watch(settings, (s) => {
  if (s) {
    mokebName.value = s.mokebName;
    logoDataUrl.value = s.logoDataUrl ?? null;
  }
});

const { data: usersList, refresh: refreshUsers } = await useFetch(
  "/api/users",
  {
    immediate: isAdmin.value,
  },
);

const { data: auditList, refresh: refreshAudit } = await useFetch(
  "/api/audit",
  {
    immediate: isAdmin.value,
  },
);

function onLogoSelect(e: Event) {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  if (file.size > 200 * 1024) {
    toast.add({
      title: "حجم تصویر لوگو نباید بیشتر از ۲۰۰ کیلوبایت باشد",
      color: "error",
    });
    input.value = "";
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    logoDataUrl.value = String(reader.result);
  };
  reader.readAsDataURL(file);
}

async function saveBranding() {
  saving.value = true;
  try {
    await $fetch("/api/settings", {
      method: "PUT",
      body: { mokebName: mokebName.value, logoDataUrl: logoDataUrl.value },
    });
    await refreshBootstrap();
    toast.add({ title: "تنظیمات موکب ذخیره شد", color: "success" });
  } finally {
    saving.value = false;
  }
}

async function activateEvent(id: number) {
  await switchEvent(id);
  await refreshBootstrap();
  toast.add({ title: "مراسم فعال تغییر کرد", color: "success" });
}

async function toggleLock(ev: MokebEvent) {
  await $fetch(`/api/events/${ev.id}`, {
    method: "PATCH",
    body: { isLocked: !ev.isLocked },
  });
  await refreshBootstrap();
  toast.add({
    title: ev.isLocked ? "قفل مراسم باز شد" : "مراسم قفل شد",
    color: "success",
  });
}

const eventModalOpen = ref(false);
const newEvent = reactive({
  name: "",
  year: "۱۴۰۵",
  description: "",
  carryOverFromEventId: 0,
});

async function createEvent() {
  saving.value = true;
  try {
    await $fetch("/api/events", {
      method: "POST",
      body: {
        ...newEvent,
        carryOverFromEventId: newEvent.carryOverFromEventId || null,
      },
    });
    await refreshBootstrap();
    toast.add({ title: "مراسم جدید ایجاد و فعال شد", color: "success" });
    eventModalOpen.value = false;
    newEvent.name = "";
    newEvent.description = "";
  } finally {
    saving.value = false;
  }
}

const userModalOpen = ref(false);
const newUser = reactive({
  displayName: "",
  username: "",
  password: "",
  role: "operator" as "admin" | "operator",
});

async function createUser() {
  saving.value = true;
  try {
    await $fetch("/api/users", { method: "POST", body: newUser });
    await refreshUsers();
    toast.add({ title: "کاربر جدید ایجاد شد", color: "success" });
    userModalOpen.value = false;
    newUser.displayName = "";
    newUser.username = "";
    newUser.password = "";
  } catch (err: unknown) {
    const e = err as { data?: { statusMessage?: string } };
    toast.add({ title: e?.data?.statusMessage || "خطا", color: "error" });
  } finally {
    saving.value = false;
  }
}

const editUserModalOpen = ref(false);
const editUserForm = reactive({
  id: 0,
  username: "",
  displayName: "",
  password: "",
  isActive: true,
});

function openEditUser(u: {
  id: number;
  username: string;
  displayName: string;
  isActive: boolean;
}) {
  editUserForm.id = u.id;
  editUserForm.username = u.username;
  editUserForm.displayName = u.displayName;
  editUserForm.password = "";
  editUserForm.isActive = u.isActive;
  editUserModalOpen.value = true;
}

async function updateUser() {
  saving.value = true;
  try {
    await $fetch("/api/users", {
      method: "POST",
      body: {
        id: editUserForm.id,
        displayName: editUserForm.displayName,
        isActive: editUserForm.isActive,
        password: editUserForm.password.trim() || undefined,
      },
    });
    await refreshUsers();
    toast.add({ title: "اطلاعات کاربر بروزرسانی شد", color: "success" });
    editUserModalOpen.value = false;
  } catch (err: unknown) {
    const e = err as { data?: { statusMessage?: string } };
    toast.add({ title: e?.data?.statusMessage || "خطا", color: "error" });
  } finally {
    saving.value = false;
  }
}

function downloadBackup() {
  if (import.meta.client) {
    localStorage.setItem("mokeb_last_backup_at", String(Date.now()));
  }
  window.location.href = "/api/backup/export";
}

const restoring = ref(false);
const confirmRestoreOpen = ref(false);
const pendingBackupPayload = ref<unknown>(null);

async function onRestoreFile(e: Event) {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  try {
    const text = await file.text();
    pendingBackupPayload.value = JSON.parse(text);
    confirmRestoreOpen.value = true;
  } catch {
    toast.add({ title: "فایل بکاپ معتبر نیست", color: "error" });
  } finally {
    input.value = "";
  }
}

function cancelRestore() {
  confirmRestoreOpen.value = false;
  pendingBackupPayload.value = null;
}

async function confirmRestore() {
  if (!pendingBackupPayload.value) return;
  restoring.value = true;
  try {
    await $fetch("/api/backup/restore", {
      method: "POST",
      body: pendingBackupPayload.value,
    });
    await refreshBootstrap();
    await refreshAudit();
    confirmRestoreOpen.value = false;
    pendingBackupPayload.value = null;
    toast.add({
      title: "اطلاعات با موفقیت از فایل بکاپ بازگردانی شد",
      color: "success",
    });
  } catch (err: unknown) {
    const ex = err as { data?: { statusMessage?: string } };
    toast.add({
      title: ex?.data?.statusMessage || "خطا در بازگردانی فایل بکاپ",
      color: "error",
    });
  } finally {
    restoring.value = false;
  }
}
</script>
