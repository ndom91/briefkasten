import { json, text } from "@sveltejs/kit"
import z from "zod"
import type { Prisma } from "$/prisma-client/client"
import { requireUser } from "$lib/auth"
import {
  type FeatureFlagOverrides,
  extractFeatureFlagOverrides,
  featureFlags as defaultFeatureFlags,
  resolveFeatureFlags,
} from "$lib/feature-flags"
import { db } from "$lib/prisma"
import { getUserFeatureFlags } from "$lib/server/feature-flags"
import type { RequestHandler } from "./$types"

const featureFlagsUpdateSchema = z.union([
  z.object({ reset: z.literal(true) }).strict(),
  z
    .object({
      flags: z
        .object({
          THEME_TOGGLE: z.boolean().optional(),
          PIN_BOOKMARK: z.boolean().optional(),
          QUICK_ADD: z.boolean().optional(),
          THEME_NATAL: z.boolean().optional(),
          THEME_CNY: z.boolean().optional(),
        })
        .strict()
        .refine(
          (flags) =>
            flags.THEME_TOGGLE !== undefined ||
            flags.PIN_BOOKMARK !== undefined ||
            flags.QUICK_ADD !== undefined ||
            flags.THEME_NATAL !== undefined ||
            flags.THEME_CNY !== undefined,
          { message: "At least one feature flag is required" }
        ),
    })
    .strict(),
])

const asSettingsRecord = (settings: unknown): Record<string, unknown> => {
  if (settings && typeof settings === "object" && !Array.isArray(settings)) {
    return { ...(settings as Record<string, unknown>) }
  }
  return {}
}

export const GET: RequestHandler = async (event) => {
  try {
    const { userId } = requireUser(event)
    return json(await getUserFeatureFlags(userId))
  } catch (error) {
    console.error(String(error))
    return new Response(String(error), { status: 401 })
  }
}

export const PUT: RequestHandler = async (event) => {
  try {
    const { userId } = requireUser(event)
    const payload = featureFlagsUpdateSchema.parse(await event.request.json())

    const existingUser = await db.user.findFirst({
      where: { id: userId },
      select: { settings: true },
    })

    const nextSettings = asSettingsRecord(existingUser?.settings)
    let nextOverrides: FeatureFlagOverrides

    if ("reset" in payload) {
      delete nextSettings.featureFlags
      nextOverrides = {}
    } else {
      const existingOverrides = extractFeatureFlagOverrides(nextSettings)
      nextOverrides = {
        ...existingOverrides,
        ...payload.flags,
      }
      nextSettings.featureFlags = nextOverrides
    }

    await db.user.update({
      where: { id: userId },
      data: {
        settings: nextSettings as Prisma.InputJsonValue,
      },
    })

    return json({
      flags: resolveFeatureFlags(nextOverrides),
      overrides: nextOverrides,
      defaults: defaultFeatureFlags,
    })
  } catch (error) {
    console.error(String(error))
    return new Response(String(error), { status: error instanceof z.ZodError ? 400 : 401 })
  }
}

export const fallback: RequestHandler = ({ request }) => {
  return text(`Invalid method ${request.method}`, { status: 405 })
}
