<script setup lang="ts">
import { Monitor, Moon, Sun } from "@lucide/vue"
import {
  computed,
  nextTick,
  onBeforeUnmount,
  shallowRef,
  watchEffect,
} from "vue"
import { useColorMode } from "#imports"
import DoodleFocusRing from "~/components/doodle/DoodleFocusRing.vue"
import DoodleStroke from "~/components/doodle/DoodleStroke.vue"

const themeOptions = [
  { value: "system", label: "跟随系统", icon: Monitor },
  { value: "light", label: "浅色", icon: Sun },
  { value: "dark", label: "深色", icon: Moon },
] as const

const inkBlotOffsets = [
  0.07, -0.05, 0.1, -0.08, 0.04, 0.09, -0.06, 0.05, -0.09, 0.03, 0.08, -0.04,
] as const

const colorMode = useColorMode()
let iconTimer: number | undefined
let celebrationTimer: number | undefined
let activeTransition: ViewTransition | undefined
let celebrationId = 0
const themeCelebration = shallowRef<{ id: number; theme: "light" | "dark" }>()

const pt = (x: number, y: number) => `${x.toFixed(1)} ${y.toFixed(1)}`

function inkBlotPath(cx: number, cy: number, radius: number, rotation: number) {
  const n = inkBlotOffsets.length
  const pts = inkBlotOffsets.map((off, i) => {
    const a = (i / n) * Math.PI * 2 + rotation
    const r = radius * (1 + off)
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r] as const
  })
  const at = (i: number) => pts[(i + n) % n]!
  let d = `M${pt(...at(0))}`
  for (let i = 0; i < n; i++) {
    const [x0, y0] = at(i - 1)
    const [x1, y1] = at(i)
    const [x2, y2] = at(i + 1)
    const [x3, y3] = at(i + 2)
    d += ` C${pt(x1 + (x2 - x0) / 6, y1 + (y2 - y0) / 6)} ${pt(x2 - (x3 - x1) / 6, y2 - (y3 - y1) / 6)} ${pt(x2, y2)}`
  }
  return `path("${d} Z")`
}

const current = computed(
  () =>
    themeOptions.find((o) => o.value === colorMode.preference) ??
    themeOptions[0],
)
const next = computed(
  () =>
    themeOptions[
      (themeOptions.indexOf(current.value) + 1) % themeOptions.length
    ]!,
)
const buttonTitle = computed(() =>
  colorMode.unknown ? "主题加载中" : `主题：${current.value.label}`,
)
const buttonLabel = computed(() =>
  colorMode.unknown
    ? "主题加载中"
    : `主题：${current.value.label}，点击切换为${next.value.label}`,
)

if (import.meta.client) {
  watchEffect(() => {
    if (!colorMode.unknown) {
      document.documentElement.dataset.themePreference = colorMode.preference
    }
  })
}

function finishTransition() {
  window.clearTimeout(iconTimer)
  activeTransition?.skipTransition()
  activeTransition = undefined
  delete document.documentElement.dataset.themeTransition
}

function celebrate(theme: "light" | "dark") {
  window.clearTimeout(celebrationTimer)
  themeCelebration.value = { id: ++celebrationId, theme }
  celebrationTimer = window.setTimeout(() => {
    themeCelebration.value = undefined
  }, 1100)
}

function cycleTheme(event: MouseEvent) {
  const root = document.documentElement
  const preference = next.value.value
  const resolved =
    preference === "system"
      ? window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light"
      : preference

  finishTransition()
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    colorMode.preference = preference
    return
  }

  const changes = resolved !== colorMode.value
  if (!changes || !document.startViewTransition) {
    root.dataset.themeTransition = "icon"
    colorMode.preference = preference
    if (changes) celebrate(resolved)
    iconTimer = window.setTimeout(finishTransition, 560)
    return
  }

  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect()
  const ox = rect.left + rect.width / 2
  const oy = rect.top + rect.height / 2
  const maxDist = Math.hypot(
    Math.max(ox, window.innerWidth - ox),
    Math.max(oy, window.innerHeight - oy),
  )
  root.style.setProperty("--theme-reveal-from", inkBlotPath(ox, oy, 4, -0.6))
  root.style.setProperty(
    "--theme-reveal-to",
    inkBlotPath(ox, oy, (maxDist / (1 + Math.min(...inkBlotOffsets))) * 1.1, 0),
  )
  root.dataset.themeTransition = "page"

  const transition = document.startViewTransition(async () => {
    colorMode.preference = preference
    await nextTick()
  })
  activeTransition = transition
  transition.finished.finally(() => {
    if (activeTransition !== transition) return
    finishTransition()
    celebrate(resolved)
  })
}

onBeforeUnmount(() => {
  finishTransition()
  window.clearTimeout(celebrationTimer)
})
</script>

<template>
  <button
    type="button"
    :disabled="colorMode.unknown"
    :aria-label="buttonLabel"
    :title="buttonTitle"
    class="wobble-on-hover doodle-focus-host relative grid size-11 cursor-pointer place-items-center text-(--text-secondary) hover:text-(--text-primary) focus-visible:text-(--text-primary)"
    @click="cycleTheme"
  >
    <span class="wobble-target grid" aria-hidden="true">
      <component
        :is="option.icon"
        v-for="option in themeOptions"
        :key="option.value"
        :data-theme-icon="option.value"
        :size="20"
        class="swap-icon theme-icon"
      />
    </span>
    <DoodleStroke
      v-if="themeCelebration"
      :key="themeCelebration.id"
      :shape="themeCelebration.theme === 'dark' ? 'stars' : 'rays'"
      :data-theme="themeCelebration.theme"
      class="theme-celebration"
    />
    <DoodleFocusRing :pad-x="0" :pad-y="0" />
  </button>
</template>

<style scoped>
html:not([data-theme-preference="light"]):not([data-theme-preference="dark"])
  .theme-icon[data-theme-icon="system"],
html[data-theme-preference="light"] .theme-icon[data-theme-icon="light"],
html[data-theme-preference="dark"] .theme-icon[data-theme-icon="dark"] {
  opacity: 1;
  rotate: 0deg;
  scale: 1;
}

.theme-celebration {
  --doodle-offset: 0;
  inset: -8px;
  width: calc(100% + 16px);
  height: calc(100% + 16px);
  stroke-width: 1.8;
  color: var(--doodle-orange);
  animation: theme-celebration 1100ms ease-out both;
}

.theme-celebration[data-theme="dark"] {
  color: var(--doodle-yellow);
}

.theme-celebration :deep(path) {
  animation: doodle-draw 420ms var(--ease-draw) both;
}

@keyframes theme-celebration {
  from {
    rotate: -12deg;
  }
  60% {
    opacity: 1;
  }
  to {
    opacity: 0;
    rotate: 8deg;
    scale: 1.12;
  }
}

@media (prefers-reduced-motion: no-preference) {
  html[data-theme-transition] .theme-icon {
    transition:
      opacity 180ms ease-out,
      rotate 520ms var(--ease-sticker),
      scale 520ms var(--ease-sticker);
  }
}
</style>
