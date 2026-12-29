export const PRIMARY_COLORS = [
  { label: "زمردی (پیش‌فرض)", value: "emerald", hex: "#10b981" },
  { label: "آبی فیروزه‌ای", value: "teal", hex: "#14b8a6" },
  { label: "آبی آسمانی", value: "sky", hex: "#0ea5e9" },
  { label: "آبی", value: "blue", hex: "#3b82f6" },
  { label: "نیلی", value: "indigo", hex: "#6366f1" },
  { label: "کهربایی", value: "amber", hex: "#f59e0b" },
  { label: "زرشکی", value: "rose", hex: "#f43f5e" },
] as const;

export const NEUTRAL_COLORS = [
  { label: "سربی (Slate)", value: "slate", hex: "#64748b" },
  { label: "خنثی (Neutral)", value: "neutral", hex: "#737373" },
  { label: "روی (Zinc)", value: "zinc", hex: "#71717a" },
  { label: "سنگی (Stone)", value: "stone", hex: "#78716c" },
  { label: "خاکستری (Gray)", value: "gray", hex: "#6b7280" },
] as const;

export const RADIUS_OPTIONS = [
  { label: "تیز", value: "0rem" },
  { label: "کم", value: "0.125rem" },
  { label: "متوسط", value: "0.25rem" },
  { label: "گرد", value: "0.5rem" },
  { label: "خیلی گرد", value: "0.75rem" },
] as const;

const STORAGE_KEY = "mokeb_theme_config";

export function useThemeConfig() {
  const appConfig = useAppConfig();
  const colorMode = useColorMode();

  const radius = useState<string>("mokeb_ui_radius", () => "0.25rem");

  function applyTheme(opts: {
    primary?: string;
    neutral?: string;
    radius?: string;
  }) {
    if (opts.primary && appConfig.ui?.colors) {
      appConfig.ui.colors.primary = opts.primary;
    }
    if (opts.neutral && appConfig.ui?.colors) {
      appConfig.ui.colors.neutral = opts.neutral;
    }
    if (opts.radius !== undefined) {
      radius.value = opts.radius;
      if (import.meta.client) {
        document.documentElement.style.setProperty("--ui-radius", opts.radius);
      }
    }
    if (import.meta.client) {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          primary: appConfig.ui?.colors?.primary ?? "emerald",
          neutral: appConfig.ui?.colors?.neutral ?? "slate",
          radius: radius.value,
        }),
      );
    }
  }

  function initTheme() {
    if (!import.meta.client) return;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          primary?: string;
          neutral?: string;
          radius?: string;
        };
        applyTheme(parsed);
      }
    } catch {
      // ignore invalid stored config
    }
  }

  function toggleColorMode() {
    colorMode.preference = colorMode.value === "dark" ? "light" : "dark";
  }

  return {
    appConfig,
    colorMode,
    radius,
    applyTheme,
    initTheme,
    toggleColorMode,
  };
}
