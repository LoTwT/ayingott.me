<script setup lang="ts">
import DoodleStroke from "~/components/doodle/DoodleStroke.vue"
</script>

<template>
  <span
    class="post-ai-badge relative isolate inline-flex shrink-0 -rotate-[1.5deg] cursor-default items-center px-1 py-0.5 font-mono text-xs leading-[1.2] font-medium whitespace-nowrap text-(--text-primary) select-none hover:rotate-0"
  >
    <DoodleStroke shape="marker" class="post-ai-badge-marker" />
    <span class="relative z-1">AI 执笔</span>
    <DoodleStroke shape="sparkle" class="post-ai-badge-sparkle" />
  </span>
</template>

<style scoped>
.post-ai-badge-marker {
  --doodle-offset: 0;
  bottom: 0;
  left: -4px;
  z-index: 0;
  width: calc(100% + 8px);
  height: 0.9em;
  stroke: var(--doodle-yellow);
  stroke-width: 14;
  opacity: 0.82;
  mix-blend-mode: multiply;
  transform-origin: left center;
}

html.dark .post-ai-badge-marker {
  opacity: 0.46;
  mix-blend-mode: normal;
}

.post-ai-badge-sparkle {
  --doodle-offset: 0;
  top: -5px;
  right: -9px;
  width: 13px;
  height: 11px;
  stroke-width: 2.3;
  color: var(--doodle-orange);
  transform-origin: 0 100%;
}

.post-ai-badge:hover .post-ai-badge-marker {
  scale: 1.06 1.08;
  opacity: 0.95;
}

html.dark .post-ai-badge:hover .post-ai-badge-marker {
  opacity: 0.6;
}

@media (prefers-reduced-motion: no-preference) {
  .post-ai-badge {
    transition: rotate 260ms var(--ease-sticker);
  }
  .post-ai-badge-marker {
    transition:
      scale 260ms var(--ease-sticker),
      opacity 180ms;
  }
  .post-ai-badge:hover .post-ai-badge-sparkle {
    animation: twinkle 520ms var(--ease-out-soft);
  }
}
</style>
