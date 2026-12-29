<template>
  <div
    class="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col lg:flex-row"
  >
    <!-- Sidebar (Desktop) -->
    <aside
      class="no-print hidden lg:flex lg:w-68 lg:flex-col lg:sticky lg:top-0 lg:h-screen border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0"
    >
      <div
        class="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-3"
      >
        <img
          v-if="settings?.logoDataUrl"
          :src="settings.logoDataUrl"
          alt="لوگوی موکب"
          class="w-11 h-11 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
        />
        <div
          v-else
          class="w-11 h-11 rounded-xl bg-primary-600 text-white flex items-center justify-center shrink-0 font-bold text-lg"
        >
          م
        </div>
        <div class="min-w-0">
          <div class="font-bold text-sm leading-tight truncate">
            {{ settings?.mokebName || "حسابداری موکب" }}
          </div>
          <div class="text-xs text-slate-500 mt-0.5">
            سامانه مالی و انبارداری
          </div>
        </div>
      </div>

      <nav class="flex-1 p-3 space-y-1 overflow-y-auto">
        <NuxtLink
          v-for="item in navItems"
          :key="item.to"
          :to="item.to"
          class="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors"
          :class="
            route.path === item.to
              ? 'bg-primary-50 text-primary-700 dark:bg-primary-950/60 dark:text-primary-300'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          "
        >
          <UIcon :name="item.icon" class="w-5 h-5 shrink-0" />
          <span>{{ item.label }}</span>
        </NuxtLink>
      </nav>

      <div
        class="p-3 pb-16 border-t border-slate-200 dark:border-slate-800 space-y-2"
      >
        <div
          class="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between"
        >
          <div class="min-w-0">
            <div class="text-xs font-semibold truncate">
              {{ user?.displayName }}
            </div>
            <div class="text-[11px] text-slate-500">
              {{ isAdmin ? "مدیر کل" : "کاربر محدود" }}
            </div>
          </div>
          <UButton
            icon="i-lucide-log-out"
            color="neutral"
            variant="ghost"
            size="xs"
            title="خروج"
            @click="logout"
          />
        </div>
      </div>
    </aside>

    <!-- Main Area -->
    <div class="flex-1 flex flex-col min-w-0">
      <!-- Top Header -->
      <header
        class="no-print sticky top-0 z-20 bg-white/90 dark:bg-slate-900/90 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-4 py-2.5 flex items-center justify-between gap-3"
      >
        <div class="flex items-center gap-2 min-w-0">
          <UButton
            class="lg:hidden shrink-0"
            icon="i-lucide-menu"
            color="neutral"
            variant="ghost"
            @click="mobileMenuOpen = true"
          />
          <div v-if="activeEvent" class="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 truncate">
            <UIcon :name="isEventLocked ? 'i-lucide-lock' : 'i-lucide-calendar'" class="w-4 h-4 shrink-0" :class="isEventLocked ? 'text-rose-500' : 'text-primary-500'" />
            <span class="font-medium text-slate-700 dark:text-slate-200 truncate">{{ activeEvent.name }}</span>
            <span class="hidden sm:inline">({{ activeEvent.year }})</span>
          </div>
        </div>

        <div class="flex items-center gap-2 shrink-0">
          <ThemePopover />
        </div>
      </header>

      <!-- Print Header (only visible when printing) -->
      <div class="hidden print-only p-4 border-b-2 border-slate-800 mb-4">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-3">
            <img
              v-if="settings?.logoDataUrl"
              :src="settings.logoDataUrl"
              class="w-12 h-12 rounded-lg object-cover"
            />
            <div>
              <h1 class="text-lg font-bold">{{ settings?.mokebName }}</h1>
              <p class="text-sm">
                مراسم: {{ activeEvent?.name }} (سال {{ activeEvent?.year }})
              </p>
            </div>
          </div>
          <div class="text-sm">تاریخ چاپ: {{ todayFa }}</div>
        </div>
      </div>

      <!-- Page Content -->
      <main
        class="flex-1 p-4 sm:p-6 pb-24 lg:pb-6 max-w-7xl w-full mx-auto relative"
      >
        <Transition name="fade">
          <div
            v-if="isNavigating"
            class="fixed inset-0 z-40 bg-slate-50/75 dark:bg-slate-950/75 backdrop-blur-sm flex items-center justify-center pointer-events-none"
          >
            <div class="flex flex-col items-center gap-4">
              <div class="relative w-16 h-16 flex items-center justify-center">
                <span class="absolute inset-0 rounded-full border-2 border-primary-500/20" />
                <span class="absolute inset-0 rounded-full border-2 border-transparent border-t-primary-500 border-l-primary-500 animate-spin" />
                <img
                  v-if="settings?.logoDataUrl"
                  :src="settings.logoDataUrl"
                  alt=""
                  class="w-10 h-10 rounded-full object-cover shadow-sm"
                >
                <div
                  v-else
                  class="w-10 h-10 rounded-full bg-primary-600 text-white flex items-center justify-center font-bold text-base shadow-sm"
                >
                  م
                </div>
              </div>
              <div class="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
                <span>در حال آماده‌سازی</span>
                <span class="flex gap-1">
                  <span class="w-1.5 h-1.5 rounded-full bg-primary-500 animate-bounce [animation-delay:-0.3s]" />
                  <span class="w-1.5 h-1.5 rounded-full bg-primary-500 animate-bounce [animation-delay:-0.15s]" />
                  <span class="w-1.5 h-1.5 rounded-full bg-primary-500 animate-bounce" />
                </span>
              </div>
            </div>
          </div>
        </Transition>
        <slot />
      </main>
    </div>

    <!-- Mobile Floating Back Button (only on subpages) -->
    <UButton
      v-if="route.path !== '/'"
      icon="i-lucide-arrow-right"
      color="neutral"
      variant="solid"
      size="sm"
      label="برگشت"
      class="no-print lg:hidden fixed bottom-16 left-4 z-30 shadow-lg rounded-full"
      @click="goBack"
    />

    <!-- Mobile Bottom Navigation Bar -->
    <nav
      class="no-print lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-t border-slate-200 dark:border-slate-800 px-2 py-1.5 grid grid-cols-5 gap-1"
    >
      <NuxtLink
        v-for="m in mobileBottomNav"
        :key="m.to"
        :to="m.to"
        class="flex flex-col items-center justify-center py-1 rounded-lg text-[10px] font-medium transition-colors"
        :class="
          route.path === m.to
            ? 'text-primary-600 dark:text-primary-400 bg-primary-50/70 dark:bg-primary-950/40'
            : 'text-slate-500 dark:text-slate-400'
        "
      >
        <UIcon :name="m.icon" class="w-5 h-5 mb-0.5" />
        <span class="truncate">{{ m.label }}</span>
      </NuxtLink>
    </nav>

    <!-- Mobile Drawer -->
    <USlideover v-model:open="mobileMenuOpen" side="right" title="منوی موکب">
      <template #body>
        <nav class="space-y-1">
          <NuxtLink
            v-for="item in navItems"
            :key="item.to"
            :to="item.to"
            class="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium"
            :class="
              route.path === item.to
                ? 'bg-primary-50 text-primary-700 dark:bg-primary-950/60 dark:text-primary-300'
                : 'text-slate-700 dark:text-slate-300'
            "
            @click="mobileMenuOpen = false"
          >
            <UIcon :name="item.icon" class="w-5 h-5" />
            <span>{{ item.label }}</span>
          </NuxtLink>
          <div
            class="pt-4 border-t border-slate-200 dark:border-slate-800 mt-4"
          >
            <UButton
              block
              color="error"
              variant="soft"
              icon="i-lucide-log-out"
              label="خروج از حساب"
              @click="logout"
            />
          </div>
        </nav>
      </template>
    </USlideover>
  </div>
</template>

<script setup lang="ts">
import { getJalaliParts } from "~~/shared/utils/format";

const route = useRoute();
const {
  user,
  settings,
  activeEvent,
  isAdmin,
  isEventLocked,
  logout,
} = useAppContext();

const mobileMenuOpen = ref(false);
const isNavigating = ref(false);
const nuxtApp = useNuxtApp();
nuxtApp.hook("page:start", () => {
  isNavigating.value = true;
});
nuxtApp.hook("page:finish", () => {
  isNavigating.value = false;
});
nuxtApp.hook("app:error", () => {
  isNavigating.value = false;
});

const todayFa = computed(() => getJalaliParts(Date.now()).fullFa);

const navItems = computed(() => [
  { label: "داشبورد و موجودی کل", to: "/", icon: "i-lucide-layout-dashboard" },
  {
    label: "مراسم‌ها و سال‌های مالی",
    to: "/events",
    icon: "i-lucide-calendar-days",
  },
  {
    label: "حساب‌های ارزی (دلار/دینار/تومان)",
    to: "/currencies",
    icon: "i-lucide-wallet",
  },
  {
    label: "فاکتور خرید و خرج روزانه",
    to: "/invoice",
    icon: "i-lucide-file-spreadsheet",
  },
  {
    label: "متبرعین و کمک‌های مردمی",
    to: "/donors",
    icon: "i-lucide-heart-handshake",
  },
  {
    label: "اقساط، قرض، طلب و فاکتور نسیه",
    to: "/open-accounts",
    icon: "i-lucide-receipt-text",
  },
  {
    label: "خرید روزانه و انبار کالا",
    to: "/inventory",
    icon: "i-lucide-package",
  },
  {
    label: "گزارش جامع پایان مراسم",
    to: "/report",
    icon: "i-lucide-file-bar-chart",
  },
  {
    label: "تنظیمات، کاربران و بکاپ",
    to: "/settings",
    icon: "i-lucide-settings",
  },
  { label: "راهنمای جامع سامانه", to: "/guide", icon: "i-lucide-book-open" },
]);

const mobileBottomNav = [
  { label: "داشبورد", to: "/", icon: "i-lucide-layout-dashboard" },
  { label: "ارزها", to: "/currencies", icon: "i-lucide-wallet" },
  { label: "متبرعین", to: "/donors", icon: "i-lucide-heart-handshake" },
  { label: "اقساط/قرض", to: "/open-accounts", icon: "i-lucide-receipt-text" },
  { label: "انبار", to: "/inventory", icon: "i-lucide-package" },
];

const router = useRouter();
function goBack() {
  if (typeof window !== "undefined" && window.history.length > 1) {
    router.back();
  } else {
    navigateTo("/");
  }
}
</script>
