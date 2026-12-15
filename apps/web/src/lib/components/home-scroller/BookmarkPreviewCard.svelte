<script lang="ts">
  import { format } from "@formkit/tempo"
  import Pin from "@lucide/svelte/icons/pin"
  import { invalidateAll } from "$app/navigation"
  import { PUBLIC_WORKER_URL } from "$env/static/public"
  import * as Tooltip from "$lib/components/ui/tooltip"
  import { BookmarksService } from "$lib/state/bookmarks.svelte"
  import { useFeatureFlags } from "$lib/state/featureFlags.svelte"
  import { MAX_PINNED_BOOKMARKS } from "$lib/types"
  import { cn } from "$lib/utils"
  import { getContext } from "$lib/utils/context"

  const { item }: { item: LoadBookmarkFlatTags } = $props()

  const bookmarksService = getContext(BookmarksService)
  const featureFlagsStore = useFeatureFlags()
  let isUpdatingPin = $state(false)

  const isPinned = $derived(featureFlagsStore.flags.PIN_BOOKMARK && Boolean(item.pinned))
  const isPinLimitReached = $derived(!isPinned && !bookmarksService.canPinMore)
  const isPinDisabled = $derived(isPinLimitReached || isUpdatingPin)

  const pinTooltipLabel = $derived(
    isPinned
      ? "Unpin bookmark"
      : isPinLimitReached
        ? `Maximum ${MAX_PINNED_BOOKMARKS} pinned bookmarks reached`
        : "Pin bookmark"
  )

  const handleTogglePin = async () => {
    if (!featureFlagsStore.flags.PIN_BOOKMARK || isPinDisabled) return
    isUpdatingPin = true
    try {
      const updated = await bookmarksService.togglePin(item)
      if (updated) {
        await invalidateAll()
      }
    } finally {
      isUpdatingPin = false
    }
  }

  const imageUrl = $derived.by(() => {
    if (item.image) {
      return `${PUBLIC_WORKER_URL}/img/s_256x144/${item.id}`
    }

    return `${PUBLIC_WORKER_URL}/img/_/https://picsum.photos/seed/${btoa(item.url).substring(item.url.length - 32, item.url.length)}/256/144.webp?bookmarkId=${item.id}`
  })

  const createdDate = $derived(
    format(item.createdAt instanceof Date ? item.createdAt : new Date(item.createdAt), {
      date: "medium",
      time: "short",
    })
  )
</script>

<div
  data-dashboard-card="bookmark"
  data-pinned={isPinned ? "true" : "false"}
  class={cn(
    "flex h-fit w-72 shrink-0 snap-start flex-col gap-3 rounded-lg border bg-white/80 p-4 shadow-sm transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:shadow-md dark:bg-neutral-900/80",
    isPinned
      ? "border-amber-400/80 hover:border-amber-500 dark:border-amber-500/60 dark:hover:border-amber-400"
      : "border-neutral-200/80 hover:border-neutral-300 dark:border-neutral-800 dark:hover:border-neutral-700"
  )}
>
  <div class="relative">
    <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
    <a
      href={item.url}
      target="_blank"
      rel="external noreferrer"
      class="block rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-300 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-neutral-700 dark:focus-visible:ring-offset-neutral-900"
    >
      <img
        src={imageUrl}
        alt={item.title}
        width="256"
        height="144"
        decoding="async"
        class="aspect-video w-64 rounded-sm bg-neutral-200 object-cover object-top dark:bg-neutral-800"
      />
    </a>
    {#if featureFlagsStore.flags.PIN_BOOKMARK}
      <Tooltip.Root>
        <Tooltip.Trigger class="absolute right-2 top-2 outline-none">
          {#snippet child({ props })}
            <span {...props} class="inline-flex">
              <button
                type="button"
                disabled={isPinDisabled}
                aria-label={pinTooltipLabel}
                aria-pressed={isPinned}
                onclick={handleTogglePin}
                class={cn(
                  "flex size-8 items-center justify-center rounded-full border shadow-sm backdrop-blur-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 disabled:cursor-not-allowed disabled:opacity-45",
                  isPinned
                    ? "border-amber-500 bg-amber-500 text-white hover:bg-amber-600 dark:border-amber-400 dark:bg-amber-500 dark:text-neutral-950 dark:hover:bg-amber-400"
                    : "border-neutral-200/80 bg-white/90 text-neutral-700 hover:bg-white hover:text-neutral-950 dark:border-neutral-700/80 dark:bg-neutral-900/90 dark:text-neutral-300 dark:hover:bg-neutral-900 dark:hover:text-neutral-100"
                )}
              >
                <Pin class={cn("size-4", isPinned && "fill-current")} />
              </button>
            </span>
          {/snippet}
        </Tooltip.Trigger>
        <Tooltip.Content side="top">
          <p>{pinTooltipLabel}</p>
        </Tooltip.Content>
      </Tooltip.Root>
    {/if}
  </div>
  <div class="flex w-64 min-w-0 flex-col gap-1">
    <div class="flex items-center justify-between gap-3">
      <div class="flex items-center gap-1.5">
        <img
          src={`${PUBLIC_WORKER_URL}/img/_/https://favicon.controld.com/${new URL(item.url).hostname}`}
          alt=""
          width="20"
          height="20"
          loading="lazy"
          decoding="async"
          class="size-5 rounded-full"
        />
        {#if isPinned}
          <span
            class="rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-700 dark:bg-amber-500/20 dark:text-amber-300"
          >
            Pinned
          </span>
        {/if}
      </div>
      <span class="shrink-0 text-sm tabular-nums text-neutral-500 dark:text-neutral-400">
        {createdDate}
      </span>
    </div>
    <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
    <a
      href={item.url}
      target="_blank"
      rel="external noreferrer"
      class="rounded-sm font-medium leading-snug text-neutral-950 transition-colors hover:text-neutral-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-300 dark:text-neutral-100 dark:hover:text-neutral-300 dark:focus-visible:ring-neutral-700"
    >
      <span class="line-clamp-2" title={item.title}>{item.title} - {item.desc}</span>
    </a>
  </div>
</div>
