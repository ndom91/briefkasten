import { toast } from "svelte-sonner"
import { useFeatureFlags } from "$lib/state/featureFlags.svelte"
import { MAX_PINNED_BOOKMARKS } from "$lib/types"

type Bookmark = LoadBookmarkFlatTags
const featureFlagsStore = useFeatureFlags()

const toTimestamp = (value: Date | string | undefined) => {
  if (!value) return 0
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime()) ? 0 : date.getTime()
}

const compareBookmarks = (a: Bookmark, b: Bookmark) => {
  if (featureFlagsStore.flags.PIN_BOOKMARK) {
    const pinDiff = Number(Boolean(b.pinned)) - Number(Boolean(a.pinned))
    if (pinDiff !== 0) return pinDiff
  }
  return toTimestamp(b.createdAt) - toTimestamp(a.createdAt)
}

const normalizeBookmarkDates = (bookmark: Bookmark): Bookmark => ({
  ...bookmark,
  createdAt: bookmark.createdAt instanceof Date ? bookmark.createdAt : new Date(bookmark.createdAt),
  updatedAt: bookmark.updatedAt instanceof Date ? bookmark.updatedAt : new Date(bookmark.updatedAt),
})

export class BookmarksService {
  bookmarks = $state<Bookmark[]>([])

  constructor(initial?: Bookmark[]) {
    if (initial) {
      this.bookmarks.push(...initial)
      this.bookmarks.sort(compareBookmarks)
    }
  }

  get pinnedCount() {
    if (!featureFlagsStore.flags.PIN_BOOKMARK) return 0
    return this.bookmarks.filter((bk) => !bk.archived && bk.pinned).length
  }

  get canPinMore() {
    return this.pinnedCount < MAX_PINNED_BOOKMARKS
  }

  add(bookmark: Bookmark | Bookmark[]) {
    if (Array.isArray(bookmark)) {
      bookmark.forEach((bk) => {
        if (this.bookmarks.find((savedBookmark) => savedBookmark.id === bk.id)) return
        this.bookmarks.unshift(bk)
      })
    } else {
      if (this.bookmarks.find((savedBookmark) => savedBookmark.id === bookmark.id)) return
      this.bookmarks.unshift(bookmark)
    }
    this.bookmarks.sort(compareBookmarks)
  }

  append(bookmark: Bookmark | Bookmark[]) {
    if (Array.isArray(bookmark)) {
      bookmark.forEach((bk) => {
        if (this.bookmarks.find((savedBookmark) => savedBookmark.id === bk.id)) return
        this.bookmarks.push(bk)
      })
    } else {
      if (this.bookmarks.find((savedBookmark) => savedBookmark.id === bookmark.id)) return
      this.bookmarks.push(bookmark)
    }
  }

  clear() {
    this.bookmarks.splice(0)
  }

  replace(bookmarks: Bookmark[]) {
    this.bookmarks.splice(0, this.bookmarks.length, ...[...bookmarks].sort(compareBookmarks))
  }

  mergePage(bookmarks: Bookmark[]) {
    const preservedTail = this.bookmarks.filter(
      (bookmark) => !bookmarks.some((incoming) => incoming.id === bookmark.id)
    )
    const merged = [...bookmarks, ...preservedTail].sort(compareBookmarks)
    this.bookmarks.splice(0, this.bookmarks.length, ...merged)
  }

  remove(bookmarkId: string) {
    const bookmarkIndex = this.bookmarks.findIndex((bk) => bk.id === bookmarkId)
    if (bookmarkIndex === -1) return
    this.bookmarks.splice(bookmarkIndex, 1)
  }

  update(bookmark: Bookmark) {
    const bookmarkIndex = this.bookmarks.findIndex((bk) => bk.id === bookmark.id)
    if (bookmarkIndex !== -1) {
      this.bookmarks[bookmarkIndex] = bookmark
      this.bookmarks.sort(compareBookmarks)
    }
  }

  upsert(bookmark: Bookmark) {
    const bookmarkIndex = this.bookmarks.findIndex((bk) => bk.id === bookmark.id)
    if (bookmarkIndex !== -1) {
      this.bookmarks[bookmarkIndex] = bookmark
    } else {
      this.bookmarks.push(bookmark)
    }
    this.bookmarks.sort(compareBookmarks)
  }

  find(bookmarkId: string) {
    return this.bookmarks.find((bk) => bk.id === bookmarkId)
  }

  async togglePin(bookmark: Bookmark): Promise<Bookmark | null> {
    if (!featureFlagsStore.flags.PIN_BOOKMARK || bookmark.archived) return null
    const nextPinned = !bookmark.pinned
    if (nextPinned && !this.canPinMore) {
      return null
    }

    const response = await fetch("/api/v1/bookmarks", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        id: bookmark.id,
        update: { pinned: nextPinned },
      }),
    })

    if (!response.ok) {
      let errorMessage = "Failed to update pin status"
      try {
        const body = (await response.json()) as { error?: string }
        if (body.error) {
          errorMessage = body.error
        }
      } catch {
        // Keep fallback error message
      }
      toast.error(errorMessage)
      return null
    }

    const { data } = (await response.json()) as { data: Bookmark }
    const updated = normalizeBookmarkDates(data)
    this.upsert(updated)
    toast.success(updated.pinned ? "Bookmark pinned" : "Bookmark unpinned")
    return updated
  }
}
