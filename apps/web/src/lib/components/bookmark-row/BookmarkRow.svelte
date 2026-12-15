<script lang="ts">
  import { format } from "@formkit/tempo"
  import Pin from "@lucide/svelte/icons/pin"
  import { invalidateAll } from "$app/navigation"
  import { page } from "$app/state"
  import { PUBLIC_WORKER_URL } from "$env/static/public"
  import { Image } from "$lib/components/image"
  import MediaQuery from "$lib/components/MediaQuery.svelte"
  import { Badge } from "$lib/components/ui/badge"
  import { BookmarksService } from "$lib/state/bookmarks.svelte"
  import { useFeatureFlags } from "$lib/state/featureFlags.svelte"
  import { useInterface } from "$lib/state/ui.svelte"
  import type { Category } from "$lib/types/zod.js"
  import { cn } from "$lib/utils"
  import { getContext } from "$lib/utils/context"
  import BookmarkActions from "./BookmarkActions.svelte"
  import DeleteDialog from "./DeleteDialog.svelte"
  import MobileBookmarkActions from "./MobileBookmarkActions.svelte"

  type CategoryVisible = Category & { visible: boolean }

  let deleteElement = $state<HTMLDialogElement>()

  const ui = useInterface()
  const featureFlagsStore = useFeatureFlags()
  const bookmarksService = getContext(BookmarksService)

  const {
    bookmark = $bindable(),
    onDelete,
    onArchived,
    onPinChange,
  }: {
    bookmark: LoadBookmarkFlatTags
    onDelete?: (bookmarkId: string) => void
    onArchived?: (bookmarkId: string) => void
    onPinChange?: (bookmark: LoadBookmarkFlatTags) => void
  } = $props()

  let isOptionsOpen = $state(false)
  let isUpdatingPin = $state(false)
  const archiveActionLabel = $derived(bookmark.archived ? "Restore" : "Archive")
  const showPin = $derived(featureFlagsStore.flags.PIN_BOOKMARK && !bookmark.archived)
  const isPinned = $derived(featureFlagsStore.flags.PIN_BOOKMARK && Boolean(bookmark.pinned))
  const isPinDisabled = $derived(!isPinned && !bookmarksService.canPinMore)

  const handleMetadataSidebarOpen = () => {
    ui.setMetadataSidebarData({
      bookmark,
      categories: page.data.categories,
      tags: page.data.tags,
    })
    ui.toggleMetadataSidebar(true)
    ui.toggleMetadataSidebarEditMode(false)
  }

  const handleArchive = async () => {
    const nextArchived = !bookmark.archived
    const response = await fetch(`/api/v1/bookmarks`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        id: bookmark.id,
        update: { archived: nextArchived },
      }),
    })
    if (response.ok) {
      onArchived?.(bookmark.id)
    }
    await invalidateAll()
  }

  const handleTogglePin = async () => {
    if (!showPin || isPinDisabled || isUpdatingPin) return
    isUpdatingPin = true
    try {
      const updated = await bookmarksService.togglePin(bookmark)
      if (updated) {
        onPinChange?.(updated)
        if (ui.metadataSidebarData.bookmark?.id === updated.id) {
          ui.setMetadataSidebarData({
            ...ui.metadataSidebarData,
            bookmark: updated,
          })
        }
        await invalidateAll()
      }
    } finally {
      isUpdatingPin = false
    }
  }

  const categories = $state(page.data.categories)
  const isBookmarkCategoryHidden = $derived(
    !!categories
      .filter((cat: CategoryVisible) => cat.visible === false)
      .find((cat: CategoryVisible) => cat.id === bookmark?.category?.id)
  )

  const imageUrl = $derived.by(() => {
    if (bookmark.image) {
      return `${PUBLIC_WORKER_URL}/img/s_260x144,pos_top/${bookmark.id}`
    } else {
      return `${PUBLIC_WORKER_URL}/img/_/https://picsum.photos/seed/${btoa(bookmark.url).substring(bookmark.url.length - 32, bookmark.url.length)}/256/144.webp?bookmarkId=${bookmark.id}`
    }
  })
</script>

<div
  tabindex={0}
  data-id={bookmark.id}
  data-pinned={isPinned ? "true" : "false"}
  role="row"
  class={cn(
    "bookmark-row relative mx-2 flex min-w-0 max-w-full gap-4 rounded-lg rounded-l-none border-l-4 p-4 outline-none transition-all duration-500 ease-(--ease-spring-3) focus:border-zinc-500 focus:bg-neutral-100 dark:focus:bg-neutral-800/40 md:mx-4 starting:-translate-y-2 starting:opacity-0",
    isPinned ? "border-amber-500/80 dark:border-amber-400/80" : "border-transparent"
  )}
  class:hidden={isBookmarkCategoryHidden}
  onpointerleave={() => (isOptionsOpen = false)}
  onpointerenter={() => (isOptionsOpen = true)}
>
  <DeleteDialog bind:dialogElement={deleteElement} bookmarkId={bookmark.id} onDeleted={onDelete} />
  <Image
    thumbhash={bookmark.imageBlur ?? ""}
    src={imageUrl}
    alt={`${new URL(bookmark.url).hostname} Screenshot`}
    class={ui.userSettings?.compact ? "hidden" : ""}
  />
  <div class="relative flex w-full flex-col gap-2 truncate">
    <span class="truncate pr-10 text-xl font-semibold md:pr-0" title={bookmark.title}>
      {bookmark.title}
    </span>
    <p class="line-clamp-2 hidden pr-10 sm:[display:-webkit-box] md:pr-0">{bookmark.desc}</p>
    <div class="text-muted flex items-center justify-start gap-2 pr-10 text-sm md:pr-0">
      <img
        src={`${PUBLIC_WORKER_URL}/img/_/https://favicon.controld.com/${new URL(bookmark.url).hostname}`}
        alt="URL Favicon"
        class="size-4 rounded-full"
      />
      <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
      <a
        target="_blank"
        rel="external noreferrer"
        href={bookmark.url}
        class="truncate text-neutral-500"
      >
        {bookmark.url}
      </a>
    </div>
    <span class="flex flex-wrap gap-2 pr-10 md:pr-0">
      {#if isPinned}
        <Badge
          variant="outline"
          class="gap-1 border-amber-400/70 bg-amber-500/10 text-amber-700 dark:border-amber-500/50 dark:bg-amber-500/20 dark:text-amber-300"
        >
          <Pin class="size-3 fill-current" />
          Pinned
        </Badge>
      {/if}
      <Badge variant="default">
        {format(
          bookmark.createdAt instanceof Date ? bookmark.createdAt : new Date(bookmark.createdAt),
          {
            date: "medium",
            time: "short",
          }
        )}
      </Badge>
      {#if bookmark.category?.name}
        <Badge variant="secondary">
          {bookmark.category.name}
        </Badge>
      {/if}
      {#if bookmark.tags?.length}
        <span class="flex flex-wrap gap-2">
          {#each bookmark.tags as tag (tag.name)}
            <Badge variant="outline">
              {tag.name}
            </Badge>
          {/each}
        </span>
      {/if}
    </span>
    <MediaQuery query="(max-width: 767px)">
      {#snippet children(matches)}
        {#if matches}
          <MobileBookmarkActions
            url={bookmark.url ?? ""}
            {handleMetadataSidebarOpen}
            handleDeleteDialogOpen={() => deleteElement?.showModal()}
            {handleArchive}
            {archiveActionLabel}
            {showPin}
            {isPinned}
            {isPinDisabled}
            isPinning={isUpdatingPin}
            {handleTogglePin}
          />
        {:else}
          <BookmarkActions
            url={bookmark.url ?? ""}
            {handleMetadataSidebarOpen}
            handleDeleteDialogOpen={() => deleteElement?.showModal()}
            {isOptionsOpen}
            {handleArchive}
            {archiveActionLabel}
            {showPin}
            {isPinned}
            {isPinDisabled}
            isPinning={isUpdatingPin}
            {handleTogglePin}
          />
        {/if}
      {/snippet}
    </MediaQuery>
  </div>
</div>
