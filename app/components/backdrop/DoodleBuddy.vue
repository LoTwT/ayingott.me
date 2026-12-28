<script setup lang="ts">
import { onBeforeUnmount, shallowRef } from "vue"

const greetings = ["嗨！", "你好呀", "别戳啦", "♪"]
const isHopping = shallowRef(false)
const greeting = shallowRef("")
let greetingIndex = 0
let timer = 0

function poke() {
  greeting.value = greetings[greetingIndex++ % greetings.length]!
  isHopping.value = false
  requestAnimationFrame(() => (isHopping.value = true))
  window.clearTimeout(timer)
  timer = window.setTimeout(() => {
    greeting.value = ""
    isHopping.value = false
  }, 1600)
}

onBeforeUnmount(() => window.clearTimeout(timer))
</script>

<template>
  <div
    class="pointer-events-none fixed inset-0 overflow-hidden"
    aria-hidden="true"
  >
    <svg class="absolute size-0">
      <filter v-for="seed in 3" :id="`buddy-boil-${seed}`" :key="seed">
        <feTurbulence
          type="fractalNoise"
          baseFrequency="0.05"
          numOctaves="2"
          :seed="seed * 7"
        />
        <feDisplacementMap in="SourceGraphic" scale="2.2" />
      </filter>
    </svg>
    <div
      class="buddy pointer-events-auto absolute -bottom-1.5 h-[84px] w-[90px] origin-bottom cursor-pointer"
      :class="{ 'is-hopping': isHopping }"
      @click="poke"
    >
      <span
        v-if="greeting"
        class="speech absolute bottom-[calc(100%+8px)] left-1/2 -rotate-4 border-2 border-(--doodle-ink) bg-(--surface-elevated) px-3 py-1 text-xs whitespace-nowrap text-(--text-primary)"
        >{{ greeting }}</span
      >
      <svg class="buddy-body size-full overflow-visible" viewBox="0 0 90 84">
        <path
          fill="var(--doodle-yellow)"
          d="M18 84 C 12 60, 16 26, 42 22 C 68 18, 76 52, 70 84"
        />
        <path
          fill="none"
          stroke="var(--doodle-green)"
          stroke-width="2.8"
          d="M42 22 C 39 14, 45 11, 43 4 M43 9 C 47 6, 51 8, 52 5"
        />
        <g class="eyes" fill="var(--doodle-ink)" stroke="none">
          <ellipse cx="35" cy="45" rx="3" ry="4.2" />
          <ellipse cx="52" cy="44" rx="3" ry="4.2" />
        </g>
        <circle
          fill="var(--doodle-pink)"
          stroke="none"
          opacity="0.7"
          cx="28"
          cy="54"
          r="4"
        />
        <circle
          fill="var(--doodle-pink)"
          stroke="none"
          opacity="0.7"
          cx="60"
          cy="53"
          r="4"
        />
        <path fill="none" d="M38 55 C 41 59, 46 59, 49 55" />
        <path fill="none" d="M19 62 C 10 64, 6 70, 7 76" />
        <path class="right-arm" fill="none" d="M69 60 C 78 56, 82 49, 80 42" />
      </svg>
    </div>
  </div>
</template>

<style scoped>
.buddy {
  left: calc(50% + 24rem + 40px);
}

@media (width < 1100px) {
  .buddy {
    left: auto;
    right: -22px;
    bottom: 96px;
    rotate: -90deg;
    scale: 0.7;
    transform-origin: center;
  }
}

.buddy-body {
  stroke: var(--doodle-ink);
  stroke-width: 2.4;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.eyes {
  transform-box: fill-box;
  transform-origin: center;
}

.right-arm {
  transform-box: fill-box;
  transform-origin: left bottom;
}

.speech {
  border-radius: var(--radius-card) var(--radius-card) var(--radius-card)
    var(--radius-sm);
}

@keyframes speech-pop {
  from {
    opacity: 0;
    scale: 0.4;
    translate: -10px 10px;
  }
}
@keyframes buddy-peek {
  from {
    translate: 0 100%;
  }
  60% {
    translate: 0 -8%;
  }
}
@keyframes buddy-boil {
  0% {
    filter: url("#buddy-boil-1");
  }
  33% {
    filter: url("#buddy-boil-2");
  }
  66% {
    filter: url("#buddy-boil-3");
  }
}
@keyframes buddy-blink {
  0%,
  96% {
    scale: 1 1;
  }
  97% {
    scale: 1 0.15;
  }
}
@keyframes buddy-wave {
  0%,
  12% {
    rotate: 0deg;
  }
  2%,
  6%,
  10% {
    rotate: -28deg;
  }
  4%,
  8% {
    rotate: 6deg;
  }
}
@keyframes buddy-hop {
  30% {
    translate: 0 -26px;
    scale: 0.94 1.08;
  }
  60% {
    translate: 0 0;
    scale: 1.08 0.92;
  }
}

@media (prefers-reduced-motion: no-preference) {
  .buddy {
    animation: buddy-peek 900ms var(--ease-sticker) 1200ms both;
  }
  .buddy-body {
    animation: buddy-boil 600ms steps(1, end) infinite;
  }
  .eyes {
    animation: buddy-blink 4.2s steps(1, end) 2s infinite;
  }
  .right-arm {
    animation: buddy-wave 8s steps(1, end) 2.6s infinite;
  }
  .buddy.is-hopping {
    animation: buddy-hop 520ms var(--ease-sticker);
  }
  .speech {
    animation: speech-pop 320ms var(--ease-sticker) both;
  }
}

@media (prefers-reduced-motion: no-preference) and (width < 1100px) {
  .buddy {
    animation: none;
  }
}
</style>
