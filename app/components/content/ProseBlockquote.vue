<script setup lang="ts">
import { onBeforeUnmount, onMounted, shallowRef, useTemplateRef } from "vue"
import DoodleStroke from "~/components/doodle/DoodleStroke.vue"

const quote = useTemplateRef<HTMLElement>("quote")
const isDrawn = shallowRef(false)
let observer: IntersectionObserver | undefined

onMounted(() => {
  const el = quote.value
  if (
    !el ||
    !window.matchMedia("(prefers-reduced-motion: no-preference)").matches
  ) {
    isDrawn.value = true
    return
  }
  observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some((e) => e.isIntersecting)) return
      isDrawn.value = true
      observer?.disconnect()
    },
    { rootMargin: "0px 0px -20% 0px" },
  )
  observer.observe(el)
})

onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <blockquote ref="quote" class="relative" :class="{ 'is-drawn': isDrawn }">
    <DoodleStroke
      shape="bracket"
      class="quote-stroke top-0 left-0 h-full w-2.5 stroke-[2.6] text-(--doodle-blue)"
    />
    <slot />
  </blockquote>
</template>

<style scoped>
.is-drawn > .quote-stroke {
  --doodle-offset: 0;
}
</style>
