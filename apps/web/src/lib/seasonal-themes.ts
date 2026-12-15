import type { FeatureFlagKey, FeatureFlags } from "$lib/feature-flags-parser"

export const SEASONAL_THEMES = ["default", "christmas", "cny"] as const
export type SeasonalTheme = (typeof SEASONAL_THEMES)[number]

export type SeasonalThemeMetadata = {
  id: SeasonalTheme
  label: string
  tagline: string
  description: string
  requiredFlag?: FeatureFlagKey
  swatches: readonly [string, string, string, string]
}

export const SEASONAL_THEME_METADATA: readonly SeasonalThemeMetadata[] = [
  {
    id: "default",
    label: "Default",
    tagline: "Clean Minimal",
    description: "Tampilan klasik Briefkasten yang bersih dan netral untuk Light & Dark mode.",
    swatches: ["#ffffff", "#f5f5f5", "#262626", "#737373"],
  },
  {
    id: "christmas",
    label: "Christmas (Natal)",
    tagline: "Tree, Gingerbread & Snow",
    description:
      "Nuansa Natal hangat dengan pohon Natal berhias kado, gingerbread man, permen tongkat, salju, dan lampu kelap-kelip.",
    requiredFlag: "EVENT_THEMES",
    swatches: ["#b91c1c", "#166534", "#d97706", "#fdf8f2"],
  },
  {
    id: "cny",
    label: "Chinese New Year",
    tagline: "Lanterns, Angpao & Gold",
    description:
      "Semarak Imlek merah-emas dengan lampion bergoyang, angpao, yuanbao emas, awan hoki, dan kelopak bunga plum.",
    requiredFlag: "EVENT_THEMES",
    swatches: ["#dc2626", "#f59e0b", "#991b1b", "#fef3c7"],
  },
] as const

const VALID_THEMES = new Set<string>(SEASONAL_THEMES)

const THEME_FLAG_MAP: Partial<Record<SeasonalTheme, FeatureFlagKey>> = {
  christmas: "EVENT_THEMES",
  cny: "EVENT_THEMES",
}

export const isSeasonalTheme = (value: unknown): value is SeasonalTheme =>
  typeof value === "string" && VALID_THEMES.has(value)

export const extractSeasonalTheme = (settings: unknown): SeasonalTheme => {
  if (!settings || typeof settings !== "object") {
    return "default"
  }
  const value = (settings as Record<string, unknown>).seasonalTheme
  return isSeasonalTheme(value) ? value : "default"
}

export const isSeasonalThemeAllowed = (theme: SeasonalTheme, flags: FeatureFlags): boolean => {
  const requiredFlag = THEME_FLAG_MAP[theme]
  return requiredFlag ? flags[requiredFlag] : true
}

export const resolveSeasonalTheme = (theme: SeasonalTheme, flags: FeatureFlags): SeasonalTheme =>
  isSeasonalThemeAllowed(theme, flags) ? theme : "default"

export const getAvailableSeasonalThemes = (flags: FeatureFlags): SeasonalThemeMetadata[] =>
  SEASONAL_THEME_METADATA.filter((item) => isSeasonalThemeAllowed(item.id, flags))
