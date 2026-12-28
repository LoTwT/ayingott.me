<script setup lang="ts">
import { computed } from "vue"

const props = withDefaults(defineProps<{ text: string; delay?: number }>(), {
  delay: 80,
})
const rotations = [-7, 5, -4, 8, -6, 3, -2, 6]
const chars = computed(() =>
  Array.from(props.text, (ch, i) => ({
    ch: ch === " " ? "\u00a0" : ch,
    style: {
      "--motion-order": i,
      "--placed-rotation": `${rotations[i % rotations.length]}deg`,
      "--placed-delay": `${props.delay}ms`,
    },
  })),
)
</script>

<template>
  <span class="sr-only">{{ text }}</span>
  <span aria-hidden="true">
    <span
      v-for="(item, i) in chars"
      :key="i"
      class="placed-character inline-block"
      :style="item.style"
      >{{ item.ch }}</span
    >
  </span>
</template>

<style scoped>
@media (prefers-reduced-motion: no-preference) {
  .placed-character {
    animation: placed 520ms var(--ease-sticker) both;
    animation-delay: calc(var(--motion-order) * 55ms + var(--placed-delay));
  }
}
</style>
