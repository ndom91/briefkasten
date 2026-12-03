<script lang="ts">
  import Moon from "@lucide/svelte/icons/moon"
  import Sun from "@lucide/svelte/icons/sun"
  import { mode, toggleMode } from "mode-watcher"
  import { Button } from "$lib/components/ui/button"

  const label = $derived(mode.current === "dark" ? "Switch to light mode" : "Switch to dark mode")
</script>

<Button
  variant="outline"
  aria-label={label}
  title={label}
  class="size-11 rounded-full p-0 transition-colors hover:bg-neutral-100 dark:hover:bg-neutral-900"
  onclick={toggleMode}
>
  {#if mode.current === "dark"}
    <Sun class="size-5" aria-hidden="true" />
  {:else}
    <Moon class="size-5" aria-hidden="true" />
  {/if}
</Button>
