<template>
  <UPopover>
    <UButton
      size="sm"
      variant="subtle"
      icon="i-lucide-palette"
      title="تنظیمات ظاهری و تم"
    />

    <template #content>
      <div class="p-4 w-72 space-y-4">
        <div>
          <div class="text-xs font-semibold text-slate-500 mb-2">
            حالت نمایش (تم)
          </div>
          <div class="grid grid-cols-3 gap-1.5">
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
          <div class="flex gap-1.5">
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
    </template>
  </UPopover>
</template>

<script setup lang="ts">
import {
  PRIMARY_COLORS,
  NEUTRAL_COLORS,
  RADIUS_OPTIONS,
} from "~/composables/useThemeConfig";

const { appConfig, colorMode, radius, applyTheme } = useThemeConfig();
</script>
