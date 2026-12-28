<script setup lang="ts">
import { ArrowLeft } from "@lucide/vue"
import DoodleFocusRing from "~/components/doodle/DoodleFocusRing.vue"
import DoodleStroke from "~/components/doodle/DoodleStroke.vue"

defineProps<{ to: string; external?: boolean; decorated?: boolean }>()
</script>

<template>
  <NuxtLink
    :to="to"
    :external="external"
    :prefetch="external ? false : undefined"
    class="back-link doodle-focus-host relative inline-flex min-h-11 items-center gap-2 text-(--text-muted) no-underline hover:text-(--text-secondary) focus-visible:text-(--text-primary)"
  >
    <ArrowLeft
      class="back-link-arrow size-4"
      :stroke-width="2"
      aria-hidden="true"
    />
    <span v-if="decorated" class="relative">
      <slot />
      <DoodleStroke shape="wave" class="doodle-wave -bottom-[0.1875rem]" />
    </span>
    <slot v-else />
    <DoodleFocusRing :pad-x="11" :pad-y="0" />
  </NuxtLink>
</template>

<style scoped>
@media (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference) {
  .back-link-arrow {
    transition: transform 260ms var(--ease-sticker);
  }
  .back-link:is(:hover, :focus-visible) .back-link-arrow {
    transform: translateX(-3px);
  }
}
</style>
