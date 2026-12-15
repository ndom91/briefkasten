import { toast } from "svelte-sonner"
import { invalidateAll } from "$app/navigation"
import {
  type FeatureFlagKey,
  type FeatureFlagOverrides,
  type FeatureFlags,
  featureFlags as defaultFeatureFlags,
  resolveFeatureFlags,
} from "$lib/feature-flags"

let overrides = $state<FeatureFlagOverrides>({})
let savingKey = $state<FeatureFlagKey | "reset" | null>(null)

const resolvedFlags = $derived<FeatureFlags>(resolveFeatureFlags(overrides))
const hasOverrides = $derived(Object.keys(overrides).length > 0)

export function useFeatureFlags() {
  return {
    get flags(): FeatureFlags {
      return resolvedFlags
    },
    get defaults(): Readonly<FeatureFlags> {
      return defaultFeatureFlags
    },
    get overrides(): FeatureFlagOverrides {
      return overrides
    },
    get hasOverrides(): boolean {
      return hasOverrides
    },
    get savingKey(): FeatureFlagKey | "reset" | null {
      return savingKey
    },
    hydrate(nextOverrides?: FeatureFlagOverrides) {
      overrides = { ...(nextOverrides ?? {}) }
    },
    async setFlag(key: FeatureFlagKey, enabled: boolean): Promise<boolean> {
      const previous = { ...overrides }
      overrides = { ...overrides, [key]: enabled }
      savingKey = key

      try {
        const response = await fetch("/api/v1/feature-flags", {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            flags: { [key]: enabled },
          }),
        })

        if (!response.ok) {
          overrides = previous
          toast.error(`Failed to update feature flag: ${await response.text()}`)
          return false
        }

        const result = (await response.json()) as { overrides?: FeatureFlagOverrides }
        if (result.overrides) {
          overrides = result.overrides
        }
        await invalidateAll()
        toast.success(`${key} ${enabled ? "enabled" : "disabled"}`)
        return true
      } catch (error) {
        overrides = previous
        toast.error(`Failed to update feature flag: ${String(error)}`)
        return false
      } finally {
        savingKey = null
      }
    },
    async resetToDefaults(): Promise<boolean> {
      const previous = { ...overrides }
      overrides = {}
      savingKey = "reset"

      try {
        const response = await fetch("/api/v1/feature-flags", {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ reset: true }),
        })

        if (!response.ok) {
          overrides = previous
          toast.error(`Failed to reset feature flags: ${await response.text()}`)
          return false
        }

        overrides = {}
        await invalidateAll()
        toast.success("Feature flags reset to YAML defaults")
        return true
      } catch (error) {
        overrides = previous
        toast.error(`Failed to reset feature flags: ${String(error)}`)
        return false
      } finally {
        savingKey = null
      }
    },
  }
}
