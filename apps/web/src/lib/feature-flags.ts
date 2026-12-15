import { featureFlags as yamlFeatureFlags } from "virtual:feature-flags"
import {
  DEFAULT_FEATURE_FLAGS,
  type FeatureFlagKey,
  type FeatureFlags,
} from "$lib/feature-flags-parser"

export type FeatureFlagOverrides = Partial<FeatureFlags>

export type FeatureFlagMetadata = {
  key: FeatureFlagKey
  label: string
  description: string
}

export const FEATURE_FLAG_KEYS = Object.keys(DEFAULT_FEATURE_FLAGS) as FeatureFlagKey[]

export const FEATURE_FLAG_METADATA: readonly FeatureFlagMetadata[] = [
  {
    key: "THEME_TOGGLE",
    label: "Theme Toggle",
    description: "Show the Light/Dark theme switch button in the navigation bar.",
  },
  {
    key: "PIN_BOOKMARK",
    label: "Pin Bookmark",
    description: "Enable pinning up to 3 bookmarks, pinned badges, counters, and priority sorting.",
  },
  {
    key: "QUICK_ADD",
    label: "Quick Add",
    description: "Show the Quick Add button in the navigation bar and enable the Alt+N shortcut.",
  },
  {
    key: "THEME_NATAL",
    label: "Christmas Theme",
    description: "Enable the festive Christmas (Natal) seasonal theme option in the theme picker.",
  },
  {
    key: "THEME_CNY",
    label: "Chinese New Year Theme",
    description: "Enable the festive Chinese New Year (Imlek) theme with red & gold lanterns.",
  },
] as const

export const featureFlags = yamlFeatureFlags
export type { FeatureFlagKey, FeatureFlags }

export const extractFeatureFlagOverrides = (settings: unknown): FeatureFlagOverrides => {
  if (!settings || typeof settings !== "object") {
    return {}
  }

  const rawFlags = (settings as Record<string, unknown>).featureFlags
  if (!rawFlags || typeof rawFlags !== "object") {
    return {}
  }

  const overrides: FeatureFlagOverrides = {}
  const record = rawFlags as Record<string, unknown>

  for (const key of FEATURE_FLAG_KEYS) {
    if (typeof record[key] === "boolean") {
      overrides[key] = record[key]
    }
  }

  return overrides
}

export const resolveFeatureFlags = (overrides?: FeatureFlagOverrides): FeatureFlags => ({
  THEME_TOGGLE: overrides?.THEME_TOGGLE ?? featureFlags.THEME_TOGGLE,
  PIN_BOOKMARK: overrides?.PIN_BOOKMARK ?? featureFlags.PIN_BOOKMARK,
  QUICK_ADD: overrides?.QUICK_ADD ?? featureFlags.QUICK_ADD,
  THEME_NATAL: overrides?.THEME_NATAL ?? featureFlags.THEME_NATAL,
  THEME_CNY: overrides?.THEME_CNY ?? featureFlags.THEME_CNY,
})

export const isFeatureEnabled = (flag: FeatureFlagKey, overrides?: FeatureFlagOverrides): boolean =>
  resolveFeatureFlags(overrides)[flag]
