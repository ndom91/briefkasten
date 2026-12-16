<script lang="ts">
  import { onDestroy, onMount } from "svelte"
  import { InfiniteLoader, LoaderState } from "svelte-infinite"
  import { toast } from "svelte-sonner"
  import { goto } from "$app/navigation"
  import { resolve } from "$app/paths"
  import { page } from "$app/state"
  import { BookmarkRow } from "$lib/components/bookmark-row"
  import EmptyState from "$lib/components/EmptyState.svelte"
  import KeyboardIndicator from "$lib/components/KeyboardIndicator.svelte"
  import LoadingIndicator from "$lib/components/LoadingIndicator.svelte"
  import { Navbar } from "$lib/components/navbar"
  import { BookmarkSearchService } from "$lib/state/bookmarkSearch.svelte"
  import { BookmarksService } from "$lib/state/bookmarks.svelte"
  import { useFeatureFlags } from "$lib/state/featureFlags.svelte"
  import { useInterface } from "$lib/state/ui.svelte"
  import { getContext } from "$lib/utils/context"
  import { isEditableTarget } from "$lib/utils/keyboard"
  import { Logger, loggerLevels } from "$lib/utils/logger"
  import FilterBar from "./FilterBar.svelte"

  const ui = useInterface()
  const featureFlagsStore = useFeatureFlags()
  const bookmarkService = getContext(BookmarksService)
  const searchService = new BookmarkSearchService()

  onMount(async () => {
    void searchService.load().catch((error) => logger.error(String(error)))

    const showQuickAdd = page.url.searchParams.get("quickAdd")
    if (featureFlagsStore.flags.QUICK_ADD && showQuickAdd === "true") {
      await goto(resolve("/bookmarks"))
      ui.toggleQuickAdd()
    }
  })

  const loaderState = new LoaderState()
  let rootElement = $state<HTMLElement>()
  const isSearching = $derived(ui.searchQuery.trim().length > 0)
  const searchResults = $derived(isSearching ? searchService.search(ui.searchQuery) : [])

  const limitLoadCount = 20
  const logger = new Logger({ level: loggerLevels.DEBUG })

  if (page.data.error) {
    logger.error(String(page.data.error))
  }

  const fetchSearchResults = async ({
    limit = limitLoadCount,
    skip = 0,
  }: {
    limit?: number
    skip?: number
  }) => {
    try {
      const searchParams = new URLSearchParams({
        archived: "false",
        skip: String(skip),
        limit: String(limit),
      })

      const searchResponse = await fetch(`/api/v1/bookmarks?${searchParams}`)
      const { data, count } = await searchResponse.json()
      return {
        data,
        count,
      }
    } catch (error) {
      console.error(String(error))
      toast.error(String(error))
    }
  }

  // Load more items on infinite scroll
  const loadMore = async () => {
    try {
      const limit = limitLoadCount
      const skip = bookmarkService.bookmarks.length

      const pageResults = await fetchSearchResults({ limit, skip })
      if (!pageResults?.data) {
        return
      }

      if (pageResults.data.length) {
        bookmarkService.append(pageResults.data)
      }

      if (bookmarkService.bookmarks.length >= pageResults.count) {
        loaderState.complete()
      } else {
        loaderState.loaded()
      }
    } catch (error) {
      console.error(String(error))

      loaderState.error()
    }
  }

  // Handle keyboard navigation of items
  const handleKeyDown = (e: KeyboardEvent) => {
    if (isEditableTarget(e.target)) {
      return
    }

    // Navigate up / down list of items
    if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "j" || e.key === "k") {
      e.preventDefault()
      const currentActiveElement = e.target as HTMLElement
      const currentActiveElementIndex = bookmarkService.bookmarks.findIndex(
        (item) => item.id === currentActiveElement.dataset.id
      )

      const nextIndex =
        e.key === "ArrowDown" || e.key === "j"
          ? currentActiveElementIndex + 1
          : currentActiveElementIndex - 1

      const nextElement = document.querySelector(
        `[data-id="${bookmarkService.bookmarks[nextIndex]?.id}"]`
      ) as HTMLElement

      if (nextElement) {
        nextElement.focus()
      }
    }

    // Open item in same tab
    if (e.key === "o") {
      e.preventDefault()
      const currentActiveElement = e.target as HTMLElement
      const currentActiveElementIndex = bookmarkService.bookmarks.findIndex(
        (item) => item.id === currentActiveElement.dataset.id
      )
      const targetLink = bookmarkService.bookmarks[currentActiveElementIndex]?.url
      if (!targetLink) {
        toast.error("No item selected")
        return
      }
      window.open(targetLink, "_target")
    }
  }

  // Reset state on unmount
  onDestroy(() => {
    if (ui.searchQuery) {
      ui.searchQuery = ""
    }
  })

  const clearSearch = () => {
    ui.searchQuery = ""
  }
</script>

<svelte:head>
  <title>Briefkasten | Bookmarks</title>
  <meta name="description" content="RSS Feeds, Bookmarks and more!" />
</svelte:head>

<svelte:window onkeydown={handleKeyDown} />

<Navbar />
<main
  class="align-start flex max-h-[calc(100vh-4rem)] w-full min-w-0 flex-col justify-start gap-2 overflow-y-scroll outline-none"
  bind:this={rootElement}
>
  {#if isSearching}
    {#if searchResults.length}
      {#each searchResults as item (item.id)}
        <BookmarkRow
          bookmark={item}
          onArchived={(bookmarkId) => {
            bookmarkService.remove(bookmarkId)
            searchService.remove(bookmarkId)
          }}
          onPinChange={(updated) => searchService.update(updated)}
        />
      {/each}
    {:else}
      <EmptyState showArrow={false} />
      <div
        class="text-muted-foreground mx-auto flex w-full max-w-md flex-col items-center gap-3 text-center"
      >
        <p>Oops, no bookmarks match "{ui.searchQuery}".</p>
        <button
          type="button"
          class="text-foreground rounded-md border px-3 py-2 text-sm hover:bg-muted"
          onclick={clearSearch}
        >
          Clear search
        </button>
      </div>
    {/if}
  {:else if bookmarkService.bookmarks?.length}
    <FilterBar />
    <InfiniteLoader
      {loaderState}
      triggerLoad={loadMore}
      intersectionOptions={{ root: rootElement }}
    >
      {#each bookmarkService.bookmarks as item (item.id)}
        <BookmarkRow
          bookmark={item}
          onArchived={(bookmarkId) => {
            bookmarkService.remove(bookmarkId)
            searchService.remove(bookmarkId)
          }}
          onPinChange={(updated) => searchService.update(updated)}
        />
      {/each}
      {#snippet loading()}
        <div class="flex items-center gap-2 py-2 text-sm text-muted-foreground">
          <LoadingIndicator size="sm" />
          <span>Loading...</span>
        </div>
      {/snippet}
      {#snippet noData()}
        {#if bookmarkService.bookmarks.length >= 10}
          <div class="text-2xl">No more data</div>
        {/if}
      {/snippet}
    </InfiniteLoader>
  {:else}
    <EmptyState />
    <ul
      class="text-muted-foreground mx-auto mt-6 w-full list-none space-y-8 p-12 text-left md:w-1/2 md:p-8 md:px-0"
    >
      <li class="relative">
        <span
          class="absolute -left-5 -top-8 -z-10 text-6xl font-bold text-neutral-500/10 dark:text-neutral-700/30"
        >
          1
        </span>
        Open the quick add form with the add button (
        <svg
          class="size-7 inline rounded-md bg-neutral-300 p-1 text-neutral-800 dark:bg-neutral-600 dark:text-neutral-100"
          data-slot="icon"
          fill="none"
          stroke-width="1.5"
          stroke="currentColor"
          viewBox="0 0 24 24"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            d="M13.5 16.875h3.375m0 0h3.375m-3.375 0V13.5m0 3.375v3.375M6 10.5h2.25a2.25 2.25 0 0 0 2.25-2.25V6a2.25 2.25 0 0 0-2.25-2.25H6A2.25 2.25 0 0 0 3.75 6v2.25A2.25 2.25 0 0 0 6 10.5Zm0 9.75h2.25A2.25 2.25 0 0 0 10.5 18v-2.25a2.25 2.25 0 0 0-2.25-2.25H6a2.25 2.25 0 0 0-2.25 2.25V18A2.25 2.25 0 0 0 6 20.25Zm9.75-9.75H18a2.25 2.25 0 0 0 2.25-2.25V6A2.25 2.25 0 0 0 18 3.75h-2.25A2.25 2.25 0 0 0 13.5 6v2.25a2.25 2.25 0 0 0 2.25 2.25Z"
          ></path>
        </svg>
        ) above <i>or</i> by using the keyboard shortcut, <KeyboardIndicator
          class="text-sm"
          key="Alt N"
        />.
      </li>
      <li class="relative">
        <span
          class="absolute -left-6 -top-8 -z-10 text-6xl font-bold text-neutral-500/10 dark:text-neutral-700/30"
        >
          2
        </span>
        Drag-and-drop a URL onto the page.
      </li>
      <li class="relative">
        <span
          class="absolute -left-6 -top-8 -z-10 text-6xl font-bold text-neutral-500/10 dark:text-neutral-700/30"
        >
          3
        </span>
        With a URL in your clipboard, paste onto the page with <KeyboardIndicator
          class="text-sm"
          key="Ctrl V"
        />.
      </li>
    </ul>
  {/if}
</main>
