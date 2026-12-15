import { json, text } from "@sveltejs/kit"
import z from "zod"
import type { Prisma } from "$/prisma-client/client"
import { requireUser } from "$lib/auth"
import { extractFeatureFlagOverrides, resolveFeatureFlags } from "$lib/feature-flags"
import { db } from "$lib/prisma"
import {
  SEASONAL_THEMES,
  getAvailableSeasonalThemes,
  isSeasonalThemeAllowed,
} from "$lib/seasonal-themes"
import { getUserSeasonalTheme } from "$lib/server/seasonal-theme"
import type { RequestHandler } from "./$types"

const themeUpdateSchema = z
  .object({
    theme: z.enum(SEASONAL_THEMES),
  })
  .strict()

const asSettingsRecord = (settings: unknown): Record<string, unknown> => {
  if (settings && typeof settings === "object" && !Array.isArray(settings)) {
    return { ...(settings as Record<string, unknown>) }
  }
  return {}
}

export const GET: RequestHandler = async (event) => {
  try {
    const { userId } = requireUser(event)
    return json(await getUserSeasonalTheme(userId))
  } catch (error) {
    console.error(String(error))
    return new Response(String(error), { status: 401 })
  }
}

export const PUT: RequestHandler = async (event) => {
  try {
    const { userId } = requireUser(event)
    const { theme } = themeUpdateSchema.parse(await event.request.json())

    const existingUser = await db.user.findFirst({
      where: { id: userId },
      select: { settings: true },
    })

    const nextSettings = asSettingsRecord(existingUser?.settings)
    const flags = resolveFeatureFlags(extractFeatureFlagOverrides(nextSettings))

    if (!isSeasonalThemeAllowed(theme, flags)) {
      return json({ error: `Theme "${theme}" is disabled by feature flags` }, { status: 403 })
    }

    if (theme === "default") {
      delete nextSettings.seasonalTheme
    } else {
      nextSettings.seasonalTheme = theme
    }

    await db.user.update({
      where: { id: userId },
      data: {
        settings: nextSettings as Prisma.InputJsonValue,
      },
    })

    return json({
      theme,
      availableThemes: getAvailableSeasonalThemes(flags).map((item) => item.id),
    })
  } catch (error) {
    console.error(String(error))
    return new Response(String(error), { status: error instanceof z.ZodError ? 400 : 401 })
  }
}

export const fallback: RequestHandler = ({ request }) => {
  return text(`Invalid method ${request.method}`, { status: 405 })
}
