import { isHttpError, json, text } from "@sveltejs/kit"
import z from "zod"
import { requireUser } from "$lib/auth"
import { db } from "$lib/prisma"
import { createBookmarks } from "$lib/server/bookmarks"
import { getUserFeatureFlags } from "$lib/server/feature-flags"
import { MAX_PINNED_BOOKMARKS } from "$lib/types"
import type { RequestHandler } from "./$types"

const bookmarkUpdateInputSchema = z
  .object({
    id: z.string().cuid(),
    update: z
      .object({
        archived: z.boolean().optional(),
        pinned: z.boolean().optional(),
      })
      .strict()
      .refine((data) => data.archived !== undefined || data.pinned !== undefined, {
        message: "At least one update field is required",
      }),
  })
  .strict()

const flattenBookmarkTags = (bookmark: LoadBookmark): LoadBookmarkFlatTags => {
  return {
    ...bookmark,
    tags: bookmark.tags.map((tag: LoadBookmark["tags"][number]) => tag.tag),
  } as LoadBookmarkFlatTags
}

// Get more Bookmarks
export const GET: RequestHandler = async (event) => {
  try {
    const { userId } = requireUser(event)
    const skip = Number(event.url.searchParams.get("skip") ?? "0")
    const limit = Number(event.url.searchParams.get("limit") ?? "10")
    const archived = event.url.searchParams.get("archived") === "true"
    const query = event.url.searchParams.get("q")?.trim()

    if (limit > 100) {
      return new Response(null, {
        status: 401,
        statusText: "Attempted to load too many items",
      })
    }

    const search = query ? query.split(/\s+/).join(" & ") : undefined
    const { flags: userFeatureFlags } = await getUserFeatureFlags(userId)

    const [data, count] = (await db.bookmark.findManyAndCount({
      take: limit,
      skip,
      where: {
        userId,
        archived,
        ...(search
          ? {
              OR: [{ title: { search } }, { url: { search } }, { desc: { search } }],
            }
          : {}),
      },
      include: {
        category: true,
        tags: { include: { tag: true } },
      },
      orderBy: userFeatureFlags.PIN_BOOKMARK
        ? [{ pinned: "desc" }, { createdAt: "desc" }]
        : [{ createdAt: "desc" }],
    })) as unknown as [LoadBookmark[], number]

    const bookmarks = data.map(flattenBookmarkTags)

    return json({
      data: bookmarks,
      count,
    })
  } catch (error) {
    console.error(String(error))
    return new Response(String(error), { status: 401 })
  }
}

// Update Bookmark
export const PUT: RequestHandler = async (event) => {
  try {
    const { userId } = requireUser(event)
    const { id, update } = bookmarkUpdateInputSchema.parse(await event.request.json())
    const { flags: userFeatureFlags } = await getUserFeatureFlags(userId)

    if (!userFeatureFlags.PIN_BOOKMARK && update.pinned !== undefined) {
      return json({ error: "Pin bookmark feature is disabled" }, { status: 403 })
    }

    const existing = await db.bookmark.findFirst({
      where: {
        id,
        userId,
      },
      select: {
        id: true,
        archived: true,
        pinned: true,
      },
    })

    if (!existing) {
      return new Response("Bookmark not found", { status: 401 })
    }

    const nextArchived = update.archived ?? existing.archived
    if (update.pinned === true && nextArchived) {
      return json({ error: "Archived bookmarks cannot be pinned" }, { status: 400 })
    }

    if (update.pinned === true && !existing.pinned) {
      const pinnedCount = await db.bookmark.count({
        where: {
          userId,
          archived: false,
          pinned: true,
        },
      })

      if (pinnedCount >= MAX_PINNED_BOOKMARKS) {
        return json(
          { error: `You can pin a maximum of ${MAX_PINNED_BOOKMARKS} bookmarks` },
          { status: 400 }
        )
      }
    }

    const updateData: { archived?: boolean; pinned?: boolean } = {}
    if (update.archived !== undefined) {
      updateData.archived = update.archived
      if (update.archived) {
        updateData.pinned = false
      }
    }
    if (update.pinned !== undefined && !updateData.archived) {
      updateData.pinned = update.pinned
    }

    const data = (await db.bookmark.update({
      data: updateData,
      where: {
        id,
        userId,
      },
      include: {
        category: true,
        tags: { include: { tag: true } },
      },
    })) as unknown as LoadBookmark

    return json({ data: flattenBookmarkTags(data) })
  } catch (error) {
    console.error(String(error))
    return new Response(String(error), { status: error instanceof z.ZodError ? 400 : 401 })
  }
}

// Create Bookmark(s)
export const POST: RequestHandler = async (event) => {
  try {
    const { userId } = requireUser(event)
    const inputData = await event.request.json()
    const bookmarks = await createBookmarks({
      inputData,
      userId,
      eventFetch: event.fetch,
      cookieHeader: event.request.headers.get("cookie") ?? "",
    })

    return json({ data: bookmarks, count: bookmarks.length })
  } catch (error) {
    console.error(String(error))
    if (isHttpError(error)) {
      return new Response(error.body.message, { status: error.status })
    }

    return new Response(String(error), { status: error instanceof z.ZodError ? 400 : 500 })
  }
}

export const fallback: RequestHandler = async ({ request }) => {
  return text(`Invalid method ${request.method}`, { status: 405 })
}
