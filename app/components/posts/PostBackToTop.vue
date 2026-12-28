<script setup lang="ts">
import { ArrowUp } from "@lucide/vue"
import { onBeforeUnmount, shallowRef, watch } from "vue"
import DoodleFocusRing from "~/components/doodle/DoodleFocusRing.vue"

const props = defineProps<{ observedTitle: HTMLElement | null }>()
const isVisible = shallowRef(false)
let observer: IntersectionObserver | undefined

watch(
  () => props.observedTitle,
  (title) => {
    observer?.disconnect()
    if (!title) return
    observer = new IntersectionObserver(([entry]) => {
      isVisible.value = !entry!.isIntersecting
    })
    observer.observe(title)
  },
  { flush: "post" },
)

onBeforeUnmount(() => observer?.disconnect())

function scrollToTop() {
  window.scrollTo({
    top: 0,
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "auto"
      : "smooth",
  })
  document.getElementById("main-content")?.focus({ preventScroll: true })
}
</script>

<template>
  <button
    type="button"
    aria-label="回到顶部"
    title="回到顶部"
    :data-visible="isVisible"
    class="back-to-top doodle-focus-host fixed right-6 bottom-6 z-10 grid size-11 cursor-pointer place-items-center rounded-full text-(--text-secondary) hover:text-(--text-primary) focus-visible:text-(--text-primary) sm:right-10 sm:bottom-10"
    @click="scrollToTop"
  >
    <ArrowUp
      :size="20"
      :stroke-width="2"
      class="back-to-top-arrow"
      aria-hidden="true"
    />
    <DoodleFocusRing :pad-x="0" :pad-y="0" />
  </button>
</template>

<style scoped>
.back-to-top {
  background: radial-gradient(
    circle,
    var(--surface-canvas) 54%,
    color-mix(in srgb, var(--surface-canvas) 82%, transparent) 76%,
    transparent 100%
  );
  opacity: 0;
  visibility: hidden;
  transition:
    opacity 180ms ease-out,
    visibility 0s linear 180ms;
}

.back-to-top[data-visible="true"] {
  opacity: 1;
  visibility: visible;
  transition:
    opacity 180ms ease-out,
    visibility 0s;
}

@media (prefers-reduced-motion: no-preference) {
  .back-to-top:is(:hover, :focus-visible) .back-to-top-arrow {
    animation: hop 520ms var(--ease-out-soft);
  }
}

@keyframes hop {
  30% {
    translate: 0 -5px;
    rotate: -6deg;
  }
  60% {
    translate: 0 1px;
    rotate: 3deg;
  }
}
</style>
