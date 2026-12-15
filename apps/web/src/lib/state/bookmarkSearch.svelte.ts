import Fuse, { type IFuseOptions } from "fuse.js"
import { useFeatureFlags } from "$lib/state/featureFlags.svelte"

type Bookmark = LoadBookmarkFlatTags
const featureFlagsStore = useFeatureFlags()

const fuseOptions: IFuseOptions<Bookmark> = {
  useTokenSearch: true,
  tokenMatch: "all",
  includeScore: true,
  keys: [
    { name: "title", weight: 2 },
    { name: "url" },
    { name: "desc" },
    { name: "category.name" },
    { name: "tags.name" },
  ],
}

export class BookmarkSearchService {
  ready = $state(false)
  private version = $state(0)
  private fuse: Fuse<Bookmark> | undefined

  async load() {
    const response = await fetch("/api/v1/bookmarks/index")
    if (!response.ok) {
      throw new Error(`Failed to load bookmark search index: ${response.status}`)
    }
    const { data } = (await response.json()) as { data: Bookmark[] }
    this.fuse = new Fuse(data, fuseOptions)
    this.ready = true
    this.version += 1
  }

  search(query: string, limit = 50): Bookmark[] {
    void this.version
    const trimmed = query.trim()
    if (!trimmed || !this.fuse) {
      return []
    }
    const results = this.fuse.search(trimmed, { limit }).map((result) => result.item)
    if (!featureFlagsStore.flags.PIN_BOOKMARK) {
      return results
    }
    return results.sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)))
  }

  add(bookmark: Bookmark) {
    this.fuse?.add(bookmark)
    this.version += 1
  }

  update(bookmark: Bookmark) {
    if (!this.fuse) return
    this.fuse.remove((doc) => (doc as Bookmark).id === bookmark.id)
    this.fuse.add(bookmark)
    this.version += 1
  }

  remove(bookmarkId: string) {
    this.fuse?.remove((doc) => (doc as Bookmark).id === bookmarkId)
    this.version += 1
  }
}
