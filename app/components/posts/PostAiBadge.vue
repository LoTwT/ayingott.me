<script setup lang="ts">
import { Sparkles } from "@lucide/vue"
</script>

<template>
  <span
    class="post-ai-badge inline-flex shrink-0 items-center gap-1 rounded-(--radius-control) px-2 py-1 font-mono text-xs leading-none font-medium whitespace-nowrap select-none"
  >
    <Sparkles
      :size="12"
      :stroke-width="2"
      class="post-ai-badge-icon shrink-0"
      aria-hidden="true"
    />
    <span>AI 写作</span>
  </span>
</template>

<style scoped>
.post-ai-badge {
  color: var(--text-primary);
  background-color: color-mix(
    in srgb,
    var(--brutal-purple) 24%,
    var(--surface-elevated)
  );
  border: 1px solid
    color-mix(in srgb, var(--content-link-violet) 48%, transparent);
}

.post-ai-badge-icon {
  color: var(--content-link-violet);
}

html.dark .post-ai-badge {
  background-color: color-mix(
    in srgb,
    var(--brutal-purple) 18%,
    var(--surface-elevated)
  );
  border-color: color-mix(in srgb, var(--content-link-violet) 42%, transparent);
}
</style>
