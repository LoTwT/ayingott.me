<script setup lang="ts">
import { ArrowLeft } from "@lucide/vue"
import DoodleFocusRing from "~/components/doodle/DoodleFocusRing.vue"
import DoodleStroke from "~/components/doodle/DoodleStroke.vue"

defineProps<{
  to: string
  // A full page load, e.g. to leave the error state on the error page.
  external?: boolean
  decorated?: boolean
}>()
</script>

<template>
  <NuxtLink
    :to="to"
    :external="external"
    :prefetch="external ? false : undefined"
    :class="{ 'back-link--decorated': decorated }"
    class="back-link doodle-focus-host relative inline-flex min-h-11 items-center gap-2 text-(--text-muted) no-underline hover:text-(--text-secondary) focus-visible:text-(--text-primary)"
  >
    <ArrowLeft
      class="back-link-arrow size-4"
      :stroke-width="2"
      aria-hidden="true"
    />
    <span v-if="decorated" class="back-link-label">
      <slot />
      <DoodleStroke shape="wave" class="back-link-underline" />
    </span>
    <slot v-else />
    <DoodleFocusRing :pad-x="11" :pad-y="0" />
  </NuxtLink>
</template>

<style scoped>
.back-link-label {
  position: relative;
}

.back-link-underline {
  bottom: -0.1875rem;
  left: 0;
  width: 100%;
  height: 0.375rem;
  stroke-width: 1.8;
  color: var(--content-link-coral);
}

/* Hover draws the coral wave on 404; keyboard focus uses the ink oval. */
.back-link:hover .back-link-underline {
  --doodle-offset: 0;
}

@media (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference) {
  .back-link-arrow {
    transition: transform 260ms var(--ease-sticker);
  }

  .back-link:hover .back-link-arrow,
  .back-link:focus-visible .back-link-arrow {
    transform: translateX(-3px);
  }
}
</style>
