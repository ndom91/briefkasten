<script lang="ts">
  import Check from "@lucide/svelte/icons/check"
  import Palette from "@lucide/svelte/icons/palette"
  import Sparkles from "@lucide/svelte/icons/sparkles"
  import TreePine from "@lucide/svelte/icons/tree-pine"
  import { Button } from "$lib/components/ui/button"
  import * as Popover from "$lib/components/ui/popover"
  import type { SeasonalTheme } from "$lib/seasonal-themes"
  import { useSeasonalTheme } from "$lib/state/seasonalTheme.svelte"
  import { cn } from "$lib/utils"

  const seasonalTheme = useSeasonalTheme()
  let open = $state(false)

  const selectTheme = async (theme: SeasonalTheme) => {
    open = false
    if (theme === seasonalTheme.theme) return
    await seasonalTheme.setTheme(theme)
  }
</script>

{#if seasonalTheme.availableThemes.length > 1}
  <Popover.Root bind:open>
    <Popover.Trigger>
      {#snippet child({ props })}
        <Button
          {...props}
          variant="outline"
          aria-label="Choose seasonal theme"
          title="Choose seasonal theme"
          class={cn(
            "size-11 rounded-full p-0 transition-colors hover:bg-neutral-100 dark:hover:bg-neutral-900",
            seasonalTheme.theme === "christmas" &&
              "border-red-500/50 text-red-700 dark:border-amber-400/50 dark:text-amber-300",
            seasonalTheme.theme === "cny" &&
              "border-red-600/50 text-red-600 dark:border-amber-400/50 dark:text-amber-300"
          )}
        >
          {#if seasonalTheme.theme === "christmas"}
            <TreePine class="size-5" aria-hidden="true" />
          {:else if seasonalTheme.theme === "cny"}
            <Sparkles class="size-5" aria-hidden="true" />
          {:else}
            <Palette class="size-5" aria-hidden="true" />
          {/if}
        </Button>
      {/snippet}
    </Popover.Trigger>
    <Popover.Content align="end" sideOffset={12} class="w-72 p-2">
      <div class="mb-1.5 px-2 pt-1 text-xs font-medium text-muted-foreground">Seasonal Theme</div>
      <div class="flex flex-col gap-1">
        {#each seasonalTheme.availableThemes as item (item.id)}
          {@const active = seasonalTheme.theme === item.id}
          <button
            type="button"
            disabled={seasonalTheme.saving}
            onclick={() => selectTheme(item.id)}
            class={cn(
              "flex w-full items-center justify-between gap-3 rounded-md px-2.5 py-2 text-left text-sm transition-colors hover:bg-accent hover:text-accent-foreground disabled:opacity-50",
              active && "bg-accent/80 font-medium"
            )}
          >
            <div class="flex items-center gap-2.5">
              {#if item.id === "christmas"}
                <TreePine class="size-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
              {:else if item.id === "cny"}
                <Sparkles class="size-4 shrink-0 text-red-600 dark:text-amber-400" />
              {:else}
                <Palette class="size-4 shrink-0 text-neutral-600 dark:text-neutral-300" />
              {/if}
              <div class="flex flex-col">
                <span>{item.label}</span>
                <span class="text-xs text-muted-foreground">{item.tagline}</span>
              </div>
            </div>
            <div class="flex items-center gap-1.5">
              <div class="flex -space-x-1">
                {#each item.swatches.slice(0, 3) as swatch (swatch)}
                  <span
                    class="block size-3 rounded-full border border-black/15 dark:border-white/20"
                    style={`background-color: ${swatch};`}
                  ></span>
                {/each}
              </div>
              {#if active}
                <Check class="size-4 text-primary" aria-hidden="true" />
              {/if}
            </div>
          </button>
        {/each}
      </div>
    </Popover.Content>
  </Popover.Root>
{/if}
