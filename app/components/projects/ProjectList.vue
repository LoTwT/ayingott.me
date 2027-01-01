<script setup lang="ts">
import { ArrowUpRight } from "@lucide/vue"
import type { Project } from "~/data/projects"
import DoodleFocusRing from "~/components/doodle/DoodleFocusRing.vue"
import DoodleStroke from "~/components/doodle/DoodleStroke.vue"
import { useTapedCardMotion } from "~/composables/useTapedCardMotion"
import { contentLinkColor } from "~/utils/profile"

defineProps<{ projects: readonly Project[] }>()
const { trackCardPointer, resetCardPointer } = useTapedCardMotion()
</script>

<template>
  <ol
    v-if="projects.length"
    class="project-list flex flex-col gap-16"
    role="list"
  >
    <li
      v-for="(project, index) in projects"
      :key="project.id"
      class="project-list-item"
      :style="{ '--motion-order': index }"
    >
      <article
        class="project-entry grid grid-cols-1 items-center gap-6"
        :aria-labelledby="`project-${project.id}`"
        :style="{
          '--content-link-color': contentLinkColor(`project:${project.id}`),
        }"
      >
        <div
          class="project-preview relative aspect-8/5 w-full max-w-[26rem] min-w-0"
          @pointerenter="trackCardPointer"
          @pointermove="trackCardPointer"
          @pointerleave="resetCardPointer"
          @pointercancel="resetCardPointer"
        >
          <div
            class="preview-paper absolute inset-0 border-[1.5px] border-(--border-default)"
          >
            <img
              v-if="project.preview?.kind === 'image'"
              :src="project.preview.src"
              :alt="project.preview.alt"
              width="800"
              height="500"
              loading="lazy"
              decoding="async"
              class="size-full object-contain"
            />
            <div
              v-else-if="project.preview?.kind === 'themed-image'"
              role="img"
              :aria-label="project.preview.label"
              class="themed-preview relative size-full overflow-hidden"
            >
              <img
                :src="project.preview.lightSrc"
                alt=""
                width="1280"
                height="800"
                loading="lazy"
                decoding="async"
                class="themed-light absolute inset-0 size-full object-contain"
              />
              <img
                :src="project.preview.darkSrc"
                alt=""
                width="1280"
                height="800"
                loading="lazy"
                decoding="async"
                class="themed-dark absolute inset-0 size-full object-contain opacity-0"
              />
            </div>
            <div
              v-else-if="project.preview?.kind === 'component'"
              role="img"
              :aria-label="project.preview.label"
              class="size-full min-w-0"
            >
              <component :is="project.preview.component" />
            </div>
            <div
              v-else
              class="grid size-full place-items-center p-6 font-display text-[2rem] [overflow-wrap:anywhere]"
              role="img"
              :aria-label="project.name"
            >
              <span aria-hidden="true">{{ project.name }}</span>
            </div>
          </div>
          <span
            class="preview-tape pointer-events-none absolute -top-2.5 left-7 z-1 h-[1.375rem] w-[4.5rem]"
            aria-hidden="true"
          />
        </div>
        <div class="min-w-0">
          <p
            class="mb-2 flex flex-wrap items-baseline gap-3 text-sm text-(--text-muted)"
          >
            <span
              class="project-number relative isolate font-mono text-xs tabular-nums"
              aria-hidden="true"
              >{{ String(index + 1).padStart(2, "0") }}</span
            >
            <span v-if="project.category">{{ project.category }}</span>
          </p>
          <h2
            :id="`project-${project.id}`"
            class="project-name font-display text-2xl leading-[1.2] font-semibold text-balance [overflow-wrap:anywhere]"
          >
            {{ project.name }}
          </h2>
          <p
            v-if="project.description?.length"
            class="project-description mt-3 text-base leading-[1.7] text-(--text-secondary)"
          >
            <template v-for="(phrase, i) in project.description" :key="i">
              <span
                v-if="phrase.trim()"
                class="inline-block w-max max-w-full align-top [overflow-wrap:anywhere]"
                >{{ phrase }}</span
              >
              <template v-else>{{ phrase }}</template>
            </template>
          </p>
          <dl
            v-if="project.facts?.length"
            class="mt-4 flex flex-col gap-1 text-sm leading-[1.7] text-(--text-muted)"
          >
            <div
              v-for="fact in project.facts"
              :key="fact.label"
              class="flex items-baseline gap-3"
            >
              <dt class="shrink-0">{{ fact.label }}</dt>
              <dd class="min-w-0 [overflow-wrap:anywhere]">{{ fact.value }}</dd>
            </div>
          </dl>
          <ul
            v-if="project.links?.length"
            class="mt-4 flex flex-wrap gap-x-6 gap-y-2"
            role="list"
          >
            <li v-for="link in project.links" :key="link.href">
              <a
                :href="link.href"
                target="_blank"
                rel="noopener noreferrer"
                :aria-label="`${project.name} · ${link.label}（新标签页打开）`"
                class="doodle-focus-host relative inline-flex min-h-11 items-center gap-2 text-(--text-primary)"
              >
                {{ link.label }}
                <ArrowUpRight :size="16" aria-hidden="true" />
                <DoodleStroke
                  shape="wave"
                  class="doodle-wave bottom-[0.4375rem]"
                />
                <DoodleFocusRing :pad-x="11" :pad-y="0" />
              </a>
            </li>
          </ul>
        </div>
      </article>
    </li>
  </ol>
  <p v-else class="text-(--text-muted)">还没有作品</p>
</template>

<style scoped>
.project-list {
  --project-card-background: #fefbf5;
  container: project-list / inline-size;
}
:global(.dark .project-list) {
  --project-card-background: var(--surface-panel);
}
:global(.dark .themed-light) {
  opacity: 0;
}
:global(.dark .themed-dark) {
  opacity: 1;
}

.project-preview {
  --tape-color: var(--doodle-yellow);
  --tape-anchor: 4rem;
  --paper-hover-turn: 0.45deg;
  perspective: 850px;
  transform: rotate(-0.65deg);
}

.project-list-item:nth-child(even) .project-preview {
  --tape-color: var(--doodle-purple);
  --tape-anchor: calc(100% - 4rem);
  --paper-hover-turn: -0.35deg;
  transform: rotate(0.5deg);
}

.preview-paper {
  --paper-lift: 0;
  background: var(--project-card-background);
  box-shadow:
    calc(4px + 5px * var(--paper-lift)) calc(4px + 5px * var(--paper-lift))
      calc(3px * var(--paper-lift) * var(--paper-lift))
      color-mix(
        in srgb,
        var(--paper-shadow)
          calc(100% - 40% * var(--paper-lift) * var(--paper-lift)),
        transparent
      ),
    0 calc(3px + 10px * var(--paper-lift))
      calc(6px + 14px * var(--paper-lift)) -4px
      color-mix(
        in srgb,
        var(--paper-shadow) calc(var(--paper-lift) * 20%),
        transparent
      );
  transform-origin: var(--tape-anchor) 0;
}

.preview-tape {
  --tape-paper-color: color-mix(in srgb, var(--tape-color) 55%, #f5ecd9);
  filter: drop-shadow(0 0.75px 0.5px rgb(34 25 16 / 16%));
  transform: rotate(-6deg);
}

.project-list-item:nth-child(even) .preview-tape {
  right: 1.75rem;
  left: auto;
  transform: rotate(5deg);
}

.preview-tape::before {
  position: absolute;
  inset: 0;
  content: "";
  background:
    url("/textures/paper-tape-grain.svg") 0 0 / 8rem 2rem,
    linear-gradient(
      174deg,
      rgb(255 255 255 / 12%),
      transparent 38%,
      rgb(52 35 18 / 5%) 62%,
      transparent 76%
    ),
    var(--tape-paper-color);
  box-shadow:
    inset 0 1px 0 rgb(255 255 255 / 20%),
    inset 0 -1px 0 rgb(52 35 18 / 8%);
  clip-path: polygon(
    2% 2%,
    34% 0,
    68% 2%,
    99% 4%,
    98% 19%,
    99% 35%,
    97% 54%,
    98% 72%,
    96% 98%,
    66% 97%,
    32% 100%,
    0 99%,
    2% 81%,
    1% 65%,
    3% 46%,
    2% 27%,
    4% 12%
  );
}

.project-number::before {
  position: absolute;
  inset: auto -0.25em 0.05em -0.25em;
  z-index: -1;
  height: 0.65em;
  background: color-mix(in srgb, var(--content-link-color) 24%, transparent);
  clip-path: polygon(1% 12%, 98% 0, 100% 86%, 3% 100%);
  content: "";
  opacity: 0;
  transform: scaleX(0.3);
  transform-origin: left center;
}

.project-entry:focus-within .project-number {
  color: var(--text-primary);
}
.project-entry:focus-within .project-number::before {
  opacity: 1;
  transform: scaleX(1);
}
.project-entry:focus-within .preview-paper {
  --paper-lift: 0.35;
}

@container project-list (min-width: 38em) {
  .project-entry {
    grid-template-columns: minmax(0, 4fr) minmax(0, 5fr);
    gap: 2rem;
  }
  .project-preview {
    max-width: none;
  }
  .project-name {
    font-size: 1.75rem;
  }
  .project-description {
    font-size: 1.0625rem;
  }
}

@media (prefers-reduced-motion: no-preference) {
  .project-list-item {
    --placed-rotation: -0.65deg;
    animation: dropped 520ms var(--ease-sticker) both;
    animation-delay: calc(min(var(--motion-order), 4) * 70ms + 120ms);
  }
  .preview-paper {
    transform: rotateX(var(--paper-pitch, calc(var(--paper-lift) * 2.4deg)))
      rotateY(var(--paper-yaw, 0deg))
      rotateZ(
        var(--paper-turn, calc(var(--paper-lift) * var(--paper-hover-turn)))
      );
    transition:
      transform 380ms var(--ease-sticker),
      box-shadow 380ms var(--ease-sticker);
  }
  .project-entry:focus-within .preview-paper {
    transition-duration: 180ms;
    transition-timing-function: cubic-bezier(0.2, 0.65, 0.3, 1);
  }
  .project-name {
    transition: translate 180ms ease-out;
  }
  .project-number {
    transition: color 180ms ease-out;
  }
  .project-number::before {
    transition:
      opacity 180ms ease-out,
      transform 220ms var(--ease-sticker);
  }
  .project-entry:focus-within .project-name {
    translate: 2px 0;
  }
}

@media (hover: hover) and (pointer: fine) {
  .project-entry:hover .project-number {
    color: var(--text-primary);
  }
  .project-entry:hover .project-number::before {
    opacity: 1;
    transform: scaleX(1);
  }
  .project-entry:hover .preview-paper {
    --paper-lift: 0.35;
  }
  .project-preview:hover .preview-paper {
    --paper-lift: 1;
  }
}

@media (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference) {
  .project-entry:hover .project-name {
    translate: 2px 0;
  }
  .project-entry:hover .preview-paper {
    transition-duration: 180ms;
    transition-timing-function: cubic-bezier(0.2, 0.65, 0.3, 1);
  }
  .project-preview:hover .preview-paper {
    --paper-lift: var(--pointer-lift, 1);
    --paper-pitch: var(--pointer-pitch, 2.4deg);
    --paper-yaw: var(--pointer-yaw, 0deg);
    --paper-turn: var(
      --pointer-turn,
      calc(var(--paper-lift) * var(--paper-hover-turn))
    );
    transition-duration: 220ms;
  }
  .project-preview[data-pointer-following]:hover .preview-paper {
    transition-duration: 140ms;
  }
}
</style>
