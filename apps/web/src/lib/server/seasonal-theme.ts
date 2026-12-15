import { extractFeatureFlagOverrides, resolveFeatureFlags } from "$lib/feature-flags"
import { db } from "$lib/prisma"
import {
  type SeasonalTheme,
  extractSeasonalTheme,
  getAvailableSeasonalThemes,
  resolveSeasonalTheme,
} from "$lib/seasonal-themes"

export const getUserSeasonalTheme = async (userId: string) => {
  const user = await db.user.findFirst({
    where: { id: userId },
    select: { settings: true },
  })
  const overrides = extractFeatureFlagOverrides(user?.settings)
  const flags = resolveFeatureFlags(overrides)
  const storedTheme: SeasonalTheme = extractSeasonalTheme(user?.settings)
  const theme = resolveSeasonalTheme(storedTheme, flags)

  return {
    theme,
    storedTheme,
    availableThemes: getAvailableSeasonalThemes(flags).map((item) => item.id),
  }
}
