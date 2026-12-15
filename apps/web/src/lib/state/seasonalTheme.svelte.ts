import { toast } from "svelte-sonner"
import { browser } from "$app/environment"
import {
  type SeasonalTheme,
  getAvailableSeasonalThemes,
  isSeasonalTheme,
  isSeasonalThemeAllowed,
  resolveSeasonalTheme,
} from "$lib/seasonal-themes"
import { useFeatureFlags } from "$lib/state/featureFlags.svelte"

const STORAGE_KEY = "briefkasten:seasonal-theme"

const readCachedTheme = (): SeasonalTheme => {
  if (!browser) return "default"
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY)
    return isSeasonalTheme(stored) ? stored : "default"
  } catch {
    return "default"
  }
}

export const applySeasonalThemeToDocument = (theme: SeasonalTheme) => {
  if (!browser) return
  if (theme === "default") {
    delete document.documentElement.dataset.seasonalTheme
  } else {
    document.documentElement.dataset.seasonalTheme = theme
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, theme)
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

const THEME_LABELS: Record<SeasonalTheme, string> = {
  default: "Default",
  christmas: "Christmas (Natal)",
  cny: "Chinese New Year",
}

const featureFlagsStore = useFeatureFlags()

let selectedTheme = $state<SeasonalTheme>(readCachedTheme())
let saving = $state(false)
let lastServerTheme: SeasonalTheme | undefined

const activeTheme = $derived<SeasonalTheme>(
  resolveSeasonalTheme(selectedTheme, featureFlagsStore.flags)
)
const availableThemes = $derived(getAvailableSeasonalThemes(featureFlagsStore.flags))

export function useSeasonalTheme() {
  return {
    get theme(): SeasonalTheme {
      return activeTheme
    },
    get selectedTheme(): SeasonalTheme {
      return selectedTheme
    },
    get availableThemes() {
      return availableThemes
    },
    get saving(): boolean {
      return saving
    },
    hydrate(nextTheme?: SeasonalTheme) {
      if (nextTheme && isSeasonalTheme(nextTheme) && nextTheme !== lastServerTheme) {
        lastServerTheme = nextTheme
        selectedTheme = nextTheme
      }
      applySeasonalThemeToDocument(resolveSeasonalTheme(selectedTheme, featureFlagsStore.flags))
    },
    syncDocument(theme: SeasonalTheme = activeTheme) {
      applySeasonalThemeToDocument(theme)
    },
    async setTheme(nextTheme: SeasonalTheme): Promise<boolean> {
      if (!isSeasonalThemeAllowed(nextTheme, featureFlagsStore.flags)) {
        toast.error(`${THEME_LABELS[nextTheme]} theme is disabled in Feature Flags`)
        return false
      }

      const previous = selectedTheme
      const previousServerTheme = lastServerTheme
      selectedTheme = nextTheme
      lastServerTheme = nextTheme
      applySeasonalThemeToDocument(nextTheme)
      saving = true

      try {
        const response = await fetch("/api/v1/theme", {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ theme: nextTheme }),
        })

        if (!response.ok) {
          selectedTheme = previous
          lastServerTheme = previousServerTheme
          applySeasonalThemeToDocument(resolveSeasonalTheme(previous, featureFlagsStore.flags))
          toast.error(`Failed to update theme: ${await response.text()}`)
          return false
        }

        toast.success(`Theme switched to ${THEME_LABELS[nextTheme]}`)
        return true
      } catch (error) {
        selectedTheme = previous
        lastServerTheme = previousServerTheme
        applySeasonalThemeToDocument(resolveSeasonalTheme(previous, featureFlagsStore.flags))
        toast.error(`Failed to update theme: ${String(error)}`)
        return false
      } finally {
        saving = false
      }
    },
  }
}
