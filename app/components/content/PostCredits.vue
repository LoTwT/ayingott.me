<template>
  <!-- Right-aligned colophon block with left-aligned lines for post sign-off credits. -->
  <div
    class="post-credits ml-auto w-fit text-left text-sm leading-relaxed text-(--text-muted)"
  >
    <slot />
  </div>
</template>

<style scoped>
.post-credits {
  margin-top: 2rem;
}

.post-credits :deep(p) {
  margin: 0;
}
</style>
