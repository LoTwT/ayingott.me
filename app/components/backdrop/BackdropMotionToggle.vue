<script setup lang="ts">
import { CircleDot, Orbit } from "@lucide/vue"
import { computed, onBeforeUnmount, shallowRef } from "vue"
import DoodleFocusRing from "~/components/doodle/DoodleFocusRing.vue"
import { useBackdropMotion } from "~/composables/useBackdropMotion"

const motionOptions = [
  { value: "animated", label: "动态", icon: Orbit },
  { value: "static", label: "静止", icon: CircleDot },
] as const

const iconTransitionDuration = 560
let iconTransitionTimeout: number | undefined
const isTransitioning = shallowRef(false)

const { isStatic, isReady, prefersReducedMotion, toggleBackdropMotion } =
  useBackdropMotion()

const isDisabled = computed(() => !isReady.value || prefersReducedMotion.value)

const buttonTitle = computed(() => {
  if (!isReady.value) return "背景加载中"
  if (prefersReducedMotion.value) return "背景：静止，已跟随系统减少动态效果"
  return isStatic.value ? "背景：静止" : "背景：动态"
})

const buttonLabel = computed(() => {
  if (!isReady.value) return "背景加载中"
  if (prefersReducedMotion.value) return "背景：静止，已跟随系统减少动态效果"
  return isStatic.value
    ? "背景：静止，点击切换为动态"
    : "背景：动态，点击切换为静止"
})

function finishIconTransition() {
  window.clearTimeout(iconTransitionTimeout)
  iconTransitionTimeout = undefined
  isTransitioning.value = false
}

function handleToggle() {
  if (isDisabled.value) return
  finishIconTransition()
  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    isTransitioning.value = true
    iconTransitionTimeout = window.setTimeout(
      finishIconTransition,
      iconTransitionDuration,
    )
  }
  toggleBackdropMotion()
}

onBeforeUnmount(() => finishIconTransition())
</script>

<template>
  <button
    type="button"
    :disabled="isDisabled"
    :aria-label="buttonLabel"
    :title="buttonTitle"
    :data-motion-transition="isTransitioning ? '' : undefined"
    class="backdrop-motion-button wobble-on-hover doodle-focus-host relative grid size-11 cursor-pointer place-items-center text-(--text-secondary) hover:text-(--text-primary) focus-visible:text-(--text-primary)"
    @click="handleToggle"
  >
    <span class="wobble-target grid" aria-hidden="true">
      <component
        :is="option.icon"
        v-for="option in motionOptions"
        :key="option.value"
        :data-motion-icon="option.value"
        :size="20"
        class="motion-icon"
      />
    </span>
    <DoodleFocusRing :pad-x="0" :pad-y="0" />
  </button>
</template>

<style scoped>
.motion-icon {
  grid-area: 1 / 1;
  opacity: 0;
  rotate: -90deg;
  scale: 0.4;
  pointer-events: none;
}

@media (prefers-reduced-motion: no-preference) {
  html:not([data-backdrop-motion="static"])
    .motion-icon[data-motion-icon="animated"],
  html[data-backdrop-motion="static"] .motion-icon[data-motion-icon="static"] {
    opacity: 1;
    rotate: 0deg;
    scale: 1;
  }

  .backdrop-motion-button[data-motion-transition] .motion-icon {
    transition:
      opacity 180ms ease-out,
      rotate 520ms var(--ease-sticker),
      scale 520ms var(--ease-sticker);
  }
}

@media (prefers-reduced-motion: reduce) {
  .backdrop-motion-button {
    color: var(--text-muted);
    cursor: default;
  }

  .backdrop-motion-button:hover {
    color: var(--text-muted);
  }

  .motion-icon[data-motion-icon="static"] {
    opacity: 1;
    rotate: 0deg;
    scale: 1;
  }
}
</style>
