<script setup lang="ts">
import {
  computed,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  watch,
} from "vue"
import DoodleFocusRing from "~/components/doodle/DoodleFocusRing.vue"
import DoodleStroke from "~/components/doodle/DoodleStroke.vue"
import PostAiBadge from "~/components/posts/PostAiBadge.vue"
import PostTagLinks from "~/components/posts/PostTagLinks.vue"
import { contentLinkColor } from "~/utils/profile"

export interface PostListItem {
  path: string
  title: string
  date: string
  tags?: string[]
  ai?: boolean
}

const props = defineProps<{ posts: readonly PostListItem[] }>()
const listRootRef = shallowRef<HTMLElement | null>(null)
const titleWidths = ref<Record<string, number>>({})
let observer: ResizeObserver | undefined
let disposed = false

function syncTitleWidths() {
  const root = listRootRef.value
  if (!root || typeof document === "undefined") return
  const next: Record<string, number> = {}
  const range = document.createRange()
  for (const el of root.querySelectorAll<HTMLElement>("[data-title-path]")) {
    const key = el.dataset.titlePath
    if (!key) continue
    range.selectNodeContents(el)
    const width = Math.ceil(range.getBoundingClientRect().width)
    if (width > 1) next[key] = width
  }
  titleWidths.value = next
}

watch(() => props.posts, syncTitleWidths, { flush: "post" })

onMounted(() => {
  syncTitleWidths()
  if (listRootRef.value && typeof ResizeObserver !== "undefined") {
    observer = new ResizeObserver(syncTitleWidths)
    observer.observe(listRootRef.value)
  }
  addEventListener("resize", syncTitleWidths, { passive: true })
  document.fonts?.ready.then(() => {
    if (!disposed) syncTitleWidths()
  })
})

onBeforeUnmount(() => {
  disposed = true
  observer?.disconnect()
  removeEventListener("resize", syncTitleWidths)
})

// Group into a Map so duplicate year IDs/keys never occur even for non-monotonic input.
const postsGroupedByYear = computed(() => {
  const byYear = new Map<string, (PostListItem & { motionOrder: number })[]>()
  props.posts.forEach((post, motionOrder) => {
    const year = post.date.slice(0, 4)
    const list = byYear.get(year) ?? []
    list.push({ ...post, motionOrder })
    byYear.set(year, list)
  })
  return [...byYear].map(([year, posts]) => ({ year, posts }))
})
</script>

<template>
  <div ref="listRootRef" class="flex flex-col gap-12">
    <section
      v-for="group in postsGroupedByYear"
      :key="group.year"
      :aria-labelledby="`posts-${group.year}`"
    >
      <h2
        :id="`posts-${group.year}`"
        class="font-mono text-sm text-(--text-muted) tabular-nums"
      >
        {{ group.year }}
      </h2>
      <ul class="mt-5 flex flex-col gap-5">
        <li
          v-for="post in group.posts"
          :key="post.path"
          class="post-list-item flex items-baseline justify-between gap-6"
          :style="{ '--motion-order': post.motionOrder }"
        >
          <div class="min-w-0">
            <NuxtLink
              :to="post.path"
              :style="{
                '--content-link-color': contentLinkColor(`post:${post.path}`),
                '--title-ink-width': titleWidths[post.path]
                  ? `${titleWidths[post.path]}px`
                  : undefined,
              }"
              class="doodle-focus-host relative inline-block text-lg font-medium text-balance text-(--text-primary)"
            >
              <span :data-title-path="post.path">{{ post.title }}</span>
              <DoodleStroke
                shape="wave"
                class="doodle-wave -bottom-0.5 w-(--title-ink-width,100%)"
              />
              <DoodleFocusRing
                :width="titleWidths[post.path]"
                :pad-x="12"
                :pad-y="4"
              />
            </NuxtLink>
            <div
              v-if="post.ai || post.tags?.length"
              class="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2"
            >
              <PostAiBadge v-if="post.ai" />
              <PostTagLinks :tags="post.tags ?? []" />
            </div>
          </div>
          <time
            :datetime="post.date"
            class="shrink-0 font-mono text-sm text-(--text-muted) tabular-nums"
          >
            {{ post.date.slice(5) }}
          </time>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
@media (prefers-reduced-motion: no-preference) {
  .post-list-item {
    --placed-rotation: -1.2deg;
    animation: dropped 520ms var(--ease-sticker) both;
    animation-delay: calc(min(var(--motion-order), 8) * 60ms + 120ms);
  }
  .post-list-item:nth-child(even) {
    --placed-rotation: 0.9deg;
  }
}
</style>
