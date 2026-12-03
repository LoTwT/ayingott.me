<script setup lang="ts">
import DoodleStroke from "~/components/doodle/DoodleStroke.vue"
</script>

<template>
  <span class="post-ai-badge">
    <DoodleStroke shape="marker" class="post-ai-badge-marker" />
    <span class="post-ai-badge-text">AI 执笔</span>
    <DoodleStroke shape="sparkle" class="post-ai-badge-sparkle" />
  </span>
</template>

<style scoped>
.post-ai-badge {
  position: relative;
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  isolation: isolate;
  padding: 2px 4px;
  font-family: var(--font-mono);
  font-size: 0.75rem;
  line-height: 1.2;
  font-weight: 500;
  color: var(--text-primary);
  white-space: nowrap;
  user-select: none;
  cursor: default;
  rotate: -1.5deg;
}

.post-ai-badge-text {
  position: relative;
  z-index: 1;
}

.post-ai-badge-marker {
  --doodle-offset: 0;
  bottom: 0;
  left: -4px;
  z-index: 0;
  width: calc(100% + 8px);
  height: 0.9em;
  stroke: var(--brutal-yellow);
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
  color: var(--brutal-orange);
  transform-origin: 0 100%;
}

.post-ai-badge:hover {
  rotate: 0deg;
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
    animation: post-ai-badge-twinkle 520ms var(--ease-out-soft);
  }
}

@keyframes post-ai-badge-twinkle {
  30% {
    scale: 1.35;
    rotate: 14deg;
  }

  60% {
    scale: 0.9;
    rotate: -6deg;
  }
}
</style>
