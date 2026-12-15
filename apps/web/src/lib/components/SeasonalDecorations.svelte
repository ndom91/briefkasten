<script lang="ts">
  import { useSeasonalTheme } from "$lib/state/seasonalTheme.svelte"

  const seasonalTheme = useSeasonalTheme()

  const snowflakes = [
    { id: 1, left: 4, size: 12, duration: 13, delay: -2, drift: 18, opacity: 0.45, glyph: "❄" },
    { id: 2, left: 11, size: 9, duration: 17, delay: -7, drift: -16, opacity: 0.35, glyph: "•" },
    { id: 3, left: 18, size: 14, duration: 15, delay: -4, drift: 22, opacity: 0.4, glyph: "❅" },
    { id: 4, left: 26, size: 8, duration: 19, delay: -11, drift: -14, opacity: 0.3, glyph: "•" },
    { id: 5, left: 34, size: 11, duration: 14, delay: -6, drift: 15, opacity: 0.4, glyph: "❄" },
    { id: 6, left: 42, size: 10, duration: 18, delay: -14, drift: -20, opacity: 0.32, glyph: "❆" },
    { id: 7, left: 50, size: 13, duration: 16, delay: -3, drift: 20, opacity: 0.42, glyph: "❄" },
    { id: 8, left: 58, size: 8, duration: 20, delay: -9, drift: -12, opacity: 0.28, glyph: "•" },
    { id: 9, left: 66, size: 12, duration: 14.5, delay: -5, drift: 16, opacity: 0.38, glyph: "❅" },
    {
      id: 10,
      left: 74,
      size: 10,
      duration: 17.5,
      delay: -12,
      drift: -18,
      opacity: 0.34,
      glyph: "❄",
    },
    { id: 11, left: 82, size: 15, duration: 15.5, delay: -1, drift: 14, opacity: 0.44, glyph: "❆" },
    { id: 12, left: 90, size: 9, duration: 19.5, delay: -8, drift: -15, opacity: 0.3, glyph: "•" },
    {
      id: 13,
      left: 96,
      size: 12,
      duration: 16.5,
      delay: -10,
      drift: 12,
      opacity: 0.38,
      glyph: "❄",
    },
  ] as const

  const fairyLights = [
    { id: 1, color: "#ef4444", delay: 0 },
    { id: 2, color: "#f59e0b", delay: 0.4 },
    { id: 3, color: "#22c55e", delay: 0.8 },
    { id: 4, color: "#fef08a", delay: 1.2 },
    { id: 5, color: "#ef4444", delay: 0.3 },
    { id: 6, color: "#22c55e", delay: 0.9 },
    { id: 7, color: "#f59e0b", delay: 1.5 },
    { id: 8, color: "#fef08a", delay: 0.2 },
    { id: 9, color: "#ef4444", delay: 0.7 },
    { id: 10, color: "#22c55e", delay: 1.1 },
    { id: 11, color: "#f59e0b", delay: 0.5 },
    { id: 12, color: "#fef08a", delay: 1.4 },
    { id: 13, color: "#ef4444", delay: 0.1 },
    { id: 14, color: "#22c55e", delay: 0.6 },
    { id: 15, color: "#f59e0b", delay: 1.0 },
    { id: 16, color: "#fef08a", delay: 1.6 },
  ] as const

  const cnySparkles = [
    { id: 1, left: 9, size: 11, duration: 14, delay: -2, color: "#f59e0b", glyph: "✦" },
    { id: 2, left: 22, size: 10, duration: 17, delay: -8, color: "#ef4444", glyph: "❀" },
    { id: 3, left: 36, size: 12, duration: 15, delay: -5, color: "#fbbf24", glyph: "✦" },
    { id: 4, left: 52, size: 9, duration: 18, delay: -11, color: "#f87171", glyph: "❀" },
    { id: 5, left: 68, size: 12, duration: 14.5, delay: -3, color: "#fbbf24", glyph: "✦" },
    { id: 6, left: 81, size: 10, duration: 16.5, delay: -9, color: "#ef4444", glyph: "❀" },
    { id: 7, left: 92, size: 11, duration: 15.5, delay: -6, color: "#f59e0b", glyph: "✦" },
  ] as const

  const plumFlowers = [
    { cx: 52, cy: 76, r: 9 },
    { cx: 92, cy: 52, r: 10 },
    { cx: 126, cy: 54, r: 9 },
    { cx: 114, cy: 32, r: 8 },
    { cx: 152, cy: 36, r: 10 },
  ] as const
</script>

{#if seasonalTheme.theme === "christmas"}
  <div
    class="seasonal-overlay pointer-events-none fixed inset-0 z-30 overflow-hidden select-none"
    aria-hidden="true"
  >
    <!-- Twinkling top festive fairy lights -->
    <div
      class="absolute inset-x-0 top-0 flex h-3.5 items-start justify-around border-t-2 border-emerald-800/40 px-4 dark:border-amber-400/35"
    >
      {#each fairyLights as bulb (bulb.id)}
        <span
          class="fairy-bulb mt-0.5 block size-2 rounded-full"
          style={`--bulb-color: ${bulb.color}; animation-delay: ${bulb.delay}s;`}
        ></span>
      {/each}
    </div>

    <!-- Gentle drifting snowflakes -->
    {#each snowflakes as flake (flake.id)}
      <span
        class="snowflake absolute -top-6 text-amber-800/50 dark:text-amber-100/80"
        style={`left: ${flake.left}%; font-size: ${flake.size}px; --fall-duration: ${flake.duration}s; --fall-delay: ${flake.delay}s; --drift-x: ${flake.drift}px; --flake-opacity: ${flake.opacity};`}
      >
        {flake.glyph}
      </span>
    {/each}

    <!-- Bottom-left: Gingerbread Man & Candy Cane -->
    <svg
      class="bob-gentle absolute bottom-2 left-20 hidden w-32 opacity-75 drop-shadow-sm dark:opacity-80 sm:block"
      viewBox="0 0 150 115"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <!-- Candy Cane -->
      <g transform="translate(88 18) rotate(14)">
        <path
          d="M14 78V26C14 14 23 6 33 6C42 6 48 13 48 22"
          stroke="#fef2f2"
          stroke-width="11"
          stroke-linecap="round"
        />
        <path
          d="M14 78V26C14 14 23 6 33 6C42 6 48 13 48 22"
          stroke="#dc2626"
          stroke-width="11"
          stroke-linecap="round"
          stroke-dasharray="9 10"
        />
      </g>
      <!-- Gingerbread Man -->
      <g transform="translate(10 12)">
        <circle cx="38" cy="24" r="16" fill="#b4692c" stroke="#7c3f14" stroke-width="2" />
        <path
          d="M12 48C8 48 6 52 8 56C10 59 15 59 22 57L24 72L16 92C14 96 18 100 23 99C27 98 30 94 33 84H43C46 94 49 98 53 99C58 100 62 96 60 92L52 72L54 57C61 59 66 59 68 56C70 52 68 48 64 48L50 45C46 41 30 41 26 45L12 48Z"
          fill="#b4692c"
          stroke="#7c3f14"
          stroke-width="2"
          stroke-linejoin="round"
        />
        <path
          d="M14 52C17 50 19 54 22 52M54 52C57 50 59 54 62 52"
          stroke="#fffbeb"
          stroke-width="2.2"
          stroke-linecap="round"
        />
        <path
          d="M19 88C22 86 24 90 27 88M49 88C52 86 54 90 57 88"
          stroke="#fffbeb"
          stroke-width="2.2"
          stroke-linecap="round"
        />
        <circle cx="32.5" cy="21" r="2.2" fill="#fffbeb" />
        <circle cx="43.5" cy="21" r="2.2" fill="#fffbeb" />
        <circle cx="28" cy="26" r="2.2" fill="#f87171" opacity="0.65" />
        <circle cx="48" cy="26" r="2.2" fill="#f87171" opacity="0.65" />
        <path
          d="M32 29C35 33 41 33 44 29"
          stroke="#fffbeb"
          stroke-width="2.2"
          stroke-linecap="round"
        />
        <path d="M32 42L38 45L32 48V42ZM44 42L38 45L44 48V42Z" fill="#dc2626" />
        <circle cx="38" cy="56" r="3.4" fill="#16a34a" stroke="#fffbeb" stroke-width="1" />
        <circle cx="38" cy="67" r="3.4" fill="#dc2626" stroke="#fffbeb" stroke-width="1" />
      </g>
    </svg>

    <!-- Bottom-right: Decorated Christmas Tree with Star & Gifts -->
    <svg
      class="absolute bottom-2 right-3 w-36 opacity-80 drop-shadow-md dark:opacity-85"
      viewBox="0 0 160 170"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect x="69" y="132" width="22" height="24" rx="3" fill="#78350f" />
      <path d="M80 22L44 70H116L80 22Z" fill="#15803d" stroke="#14532d" stroke-width="2" />
      <path d="M80 48L32 104H128L80 48Z" fill="#166534" stroke="#14532d" stroke-width="2" />
      <path d="M80 78L20 138H140L80 78Z" fill="#14532d" stroke="#052e16" stroke-width="2" />
      <path
        d="M52 64C66 72 94 72 108 64M40 96C62 107 98 107 120 96M28 128C56 140 104 140 132 128"
        stroke="#fbbf24"
        stroke-width="2.4"
        stroke-linecap="round"
        stroke-dasharray="4 5"
      />
      <path
        class="twinkle-star"
        d="M80 4L84.4 13.8L95 15L87 22.2L89.2 32.6L80 27.2L70.8 32.6L73 22.2L65 15L75.6 13.8L80 4Z"
        fill="#fbbf24"
        stroke="#f59e0b"
        stroke-width="1.4"
      />
      <circle cx="72" cy="56" r="4.5" fill="#ef4444" />
      <circle cx="91" cy="60" r="4" fill="#fbbf24" />
      <circle cx="62" cy="86" r="4.5" fill="#38bdf8" />
      <circle cx="85" cy="90" r="5" fill="#ef4444" />
      <circle cx="104" cy="94" r="4" fill="#fbbf24" />
      <circle cx="50" cy="118" r="5" fill="#fbbf24" />
      <circle cx="76" cy="122" r="4.5" fill="#ef4444" />
      <circle cx="108" cy="120" r="5" fill="#38bdf8" />
      <g transform="translate(20 136)">
        <rect width="30" height="24" rx="3" fill="#dc2626" />
        <rect x="12" width="6" height="24" fill="#fde047" />
        <rect y="9" width="30" height="5" fill="#fde047" />
      </g>
      <g transform="translate(106 140)">
        <rect width="26" height="20" rx="3" fill="#2563eb" />
        <rect x="10" width="5" height="20" fill="#f87171" />
        <rect y="7" width="26" height="4.5" fill="#f87171" />
      </g>
    </svg>
  </div>
{:else if seasonalTheme.theme === "cny"}
  <div
    class="seasonal-overlay pointer-events-none fixed inset-0 z-30 overflow-hidden select-none"
    aria-hidden="true"
  >
    <!-- Top imperial red-gold ribbon -->
    <div
      class="absolute inset-x-0 top-0 h-[3px] bg-linear-to-r from-red-700 via-amber-400 to-red-700 opacity-90"
    ></div>

    <!-- Top-left Hanging Chinese Lantern (Lampion) -->
    <svg
      class="lantern-sway absolute left-20 top-0 hidden w-20 origin-top opacity-85 drop-shadow-md sm:block"
      viewBox="0 0 80 130"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <line x1="40" y1="0" x2="40" y2="20" stroke="#f59e0b" stroke-width="2.5" />
      <rect x="28" y="18" width="24" height="7" rx="2" fill="#f59e0b" />
      <ellipse cx="40" cy="54" rx="28" ry="30" fill="#dc2626" stroke="#fbbf24" stroke-width="2" />
      <ellipse cx="40" cy="54" rx="15" ry="30" stroke="#fbbf24" stroke-width="1.4" opacity="0.8" />
      <rect x="33" y="47" width="14" height="14" transform="rotate(45 40 54)" fill="#fbbf24" />
      <rect x="28" y="82" width="24" height="7" rx="2" fill="#f59e0b" />
      <path
        d="M34 89V118M40 89V124M46 89V118"
        stroke="#fbbf24"
        stroke-width="2"
        stroke-linecap="round"
      />
    </svg>

    <!-- Top-right Hanging Chinese Lantern (Lampion) -->
    <svg
      class="lantern-sway-alt absolute right-5 top-0 w-20 origin-top opacity-85 drop-shadow-md"
      viewBox="0 0 80 130"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <line x1="40" y1="0" x2="40" y2="20" stroke="#f59e0b" stroke-width="2.5" />
      <rect x="28" y="18" width="24" height="7" rx="2" fill="#f59e0b" />
      <ellipse cx="40" cy="54" rx="28" ry="30" fill="#dc2626" stroke="#fbbf24" stroke-width="2" />
      <ellipse cx="40" cy="54" rx="15" ry="30" stroke="#fbbf24" stroke-width="1.4" opacity="0.8" />
      <rect x="33" y="47" width="14" height="14" transform="rotate(45 40 54)" fill="#fbbf24" />
      <rect x="28" y="82" width="24" height="7" rx="2" fill="#f59e0b" />
      <path
        d="M34 89V118M40 89V124M46 89V118"
        stroke="#fbbf24"
        stroke-width="2"
        stroke-linecap="round"
      />
    </svg>

    <!-- Drifting golden sparkles & plum petals -->
    {#each cnySparkles as item (item.id)}
      <span
        class="snowflake absolute -top-6"
        style={`left: ${item.left}%; font-size: ${item.size}px; color: ${item.color}; --fall-duration: ${item.duration}s; --fall-delay: ${item.delay}s; --drift-x: 16px; --flake-opacity: 0.42;`}
      >
        {item.glyph}
      </span>
    {/each}

    <!-- Bottom-left: Plum Blossom Branch -->
    <svg
      class="absolute bottom-2 left-20 hidden w-40 opacity-80 sm:block"
      viewBox="0 0 170 110"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M6 102C42 82 78 68 122 56C136 52 148 44 160 32M72 72C82 54 96 42 114 34"
        stroke="#7c2d12"
        stroke-width="4"
        stroke-linecap="round"
      />
      {#each plumFlowers as flower (flower.cx)}
        <g>
          <circle cx={flower.cx} cy={flower.cy - 5} r={flower.r * 0.55} fill="#fb7185" />
          <circle cx={flower.cx + 5} cy={flower.cy - 1} r={flower.r * 0.55} fill="#f43f5e" />
          <circle cx={flower.cx + 3} cy={flower.cy + 5} r={flower.r * 0.55} fill="#fb7185" />
          <circle cx={flower.cx - 3} cy={flower.cy + 5} r={flower.r * 0.55} fill="#f43f5e" />
          <circle cx={flower.cx - 5} cy={flower.cy - 1} r={flower.r * 0.55} fill="#fb7185" />
          <circle cx={flower.cx} cy={flower.cy} r="3" fill="#fde047" />
        </g>
      {/each}
    </svg>

    <!-- Bottom-right: Lucky Angpao, Gold Ingot (Yuanbao) & Auspicious Cloud -->
    <svg
      class="absolute bottom-2 right-3 w-44 opacity-85 drop-shadow-md dark:opacity-90"
      viewBox="0 0 190 130"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M18 110C18 100 28 94 38 98C44 86 62 84 72 94C80 92 90 98 88 108H18Z"
        fill="#fbbf24"
        opacity="0.3"
      />
      <g transform="translate(100 24) rotate(8)">
        <rect width="66" height="90" rx="7" fill="#dc2626" stroke="#fbbf24" stroke-width="2.5" />
        <path d="M2 24C22 38 44 38 64 24" stroke="#fbbf24" stroke-width="2.2" />
        <circle cx="33" cy="54" r="14" fill="#fbbf24" />
        <rect x="27" y="48" width="12" height="12" transform="rotate(45 33 54)" fill="#dc2626" />
      </g>
      <g class="bob-gentle" transform="translate(26 62)">
        <ellipse cx="42" cy="24" rx="18" ry="11" fill="#fde047" stroke="#d97706" stroke-width="2" />
        <path
          d="M10 26C16 46 68 46 74 26L66 50C54 58 30 58 18 50L10 26Z"
          fill="#f59e0b"
          stroke="#b45309"
          stroke-width="2"
          stroke-linejoin="round"
        />
      </g>
    </svg>
  </div>
{/if}

<style>
  .fairy-bulb {
    background-color: var(--bulb-color);
    box-shadow:
      0 0 6px var(--bulb-color),
      0 0 12px var(--bulb-color);
    animation: twinkle 2.4s ease-in-out infinite;
  }

  .twinkle-star {
    animation: twinkle 2.8s ease-in-out infinite;
  }

  .bob-gentle {
    animation: bob 4.5s ease-in-out infinite;
  }

  .lantern-sway {
    animation: sway 4.8s ease-in-out infinite;
  }

  .lantern-sway-alt {
    animation: sway 5.4s ease-in-out -1.8s infinite;
  }

  .snowflake {
    opacity: var(--flake-opacity);
    animation: snowfall var(--fall-duration) linear var(--fall-delay) infinite;
    will-change: transform;
  }

  @keyframes twinkle {
    0%,
    100% {
      opacity: 0.45;
      transform: scale(0.9);
    }
    50% {
      opacity: 1;
      transform: scale(1.12);
    }
  }

  @keyframes bob {
    0%,
    100% {
      transform: translateY(0);
    }
    50% {
      transform: translateY(-6px);
    }
  }

  @keyframes sway {
    0%,
    100% {
      transform: rotate(-4deg);
    }
    50% {
      transform: rotate(4deg);
    }
  }

  @keyframes snowfall {
    0% {
      transform: translate3d(0, -10vh, 0) rotate(0deg);
    }
    50% {
      transform: translate3d(var(--drift-x), 52vh, 0) rotate(180deg);
    }
    100% {
      transform: translate3d(calc(var(--drift-x) * -0.5), 108vh, 0) rotate(360deg);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .fairy-bulb,
    .twinkle-star,
    .bob-gentle,
    .lantern-sway,
    .lantern-sway-alt,
    .snowflake {
      animation: none;
    }
    .snowflake {
      display: none;
    }
  }
</style>
