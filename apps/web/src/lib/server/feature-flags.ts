import {
  type FeatureFlagOverrides,
  type FeatureFlags,
  extractFeatureFlagOverrides,
  featureFlags as defaultFeatureFlags,
  resolveFeatureFlags,
} from "$lib/feature-flags"
import { db } from "$lib/prisma"

export type UserFeatureFlagsResult = {
  flags: FeatureFlags
  overrides: FeatureFlagOverrides
  defaults: Readonly<FeatureFlags>
}

export const asSettingsRecord = (settings: unknown): Record<string, unknown> => {
  if (settings && typeof settings === "object" && !Array.isArray(settings)) {
    return { ...(settings as Record<string, unknown>) }
  }
  return {}
}

export const getUserFeatureFlags = async (userId: string): Promise<UserFeatureFlagsResult> => {
  const user = await db.user.findFirst({
    where: { id: userId },
    select: { settings: true },
  })
  const overrides = extractFeatureFlagOverrides(user?.settings)
  return {
    flags: resolveFeatureFlags(overrides),
    overrides,
    defaults: defaultFeatureFlags,
  }
}
