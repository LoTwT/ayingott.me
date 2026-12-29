<script setup lang="ts">
import { List } from "@lucide/vue"
import {
  computed,
  defineAsyncComponent,
  onBeforeUnmount,
  onMounted,
  shallowRef,
  useTemplateRef,
  watch,
} from "vue"
import DoodleFocusRing from "~/components/doodle/DoodleFocusRing.vue"
import type { FlatTocItem } from "~/components/posts/PostTocSheet.vue"

export interface PostTocLink {
  id: string
  depth: number
  text: string
  children?: readonly PostTocLink[]
}

const PostTocSheet = defineAsyncComponent(
  () => import("~/components/posts/PostTocSheet.vue"),
)

const DESKTOP_MEDIA_QUERY = "(min-width: 80rem)"
const SCROLL_IDLE_UNLOCK_MS = 140
const USER_SCROLL_KEYS = new Set([
  "ArrowUp",
  "ArrowDown",
  "PageUp",
  "PageDown",
  "Home",
  "End",
  " ",
])

const props = withDefaults(
  defineProps<{
    links: readonly PostTocLink[]
    backToTopVisible?: boolean
  }>(),
  { backToTopVisible: false },
)

const flatLinks = computed<readonly FlatTocItem[]>(() => {
  const result: FlatTocItem[] = []
  for (const link of props.links) {
    result.push({
      id: link.id,
      depth: link.depth,
      text: link.text,
      parentId: link.id,
    })
    for (const child of link.children ?? []) {
      result.push({
        id: child.id,
        depth: child.depth,
        text: child.text,
        parentId: link.id,
      })
    }
  }
  return result
})

const shouldRender = computed(() => flatLinks.value.length >= 3)

const activeId = shallowRef(flatLinks.value[0]?.id ?? "")
const isDrawerOpen = shallowRef(false)
const desktopListRef = useTemplateRef<HTMLOListElement>("desktopList")
const sheetComponentRef = useTemplateRef<{ dismiss: () => void }>("tocSheet")

const activeParentId = computed(() => {
  const current = flatLinks.value.find((item) => item.id === activeId.value)
  return current?.parentId ?? props.links[0]?.id ?? ""
})

let scrollRaf = 0
let scrollLockTimer = 0
let isScrollLocked = false
let desktopMediaQuery: MediaQueryList | undefined

function unlockScrollSpy() {
  if (!isScrollLocked) return
  isScrollLocked = false
  window.clearTimeout(scrollLockTimer)
  scrollLockTimer = 0
}

function scheduleUnlockScrollSpy() {
  window.clearTimeout(scrollLockTimer)
  scrollLockTimer = window.setTimeout(() => {
    isScrollLocked = false
    scrollLockTimer = 0
  }, SCROLL_IDLE_UNLOCK_MS)
}

function handleUserScrollKey(event: KeyboardEvent) {
  if (!isScrollLocked || !USER_SCROLL_KEYS.has(event.key)) return
  if (event.key === " " && event.target instanceof HTMLButtonElement) return
  unlockScrollSpy()
}

function syncActiveHeading() {
  if (isScrollLocked || flatLinks.value.length === 0) return

  const activationOffset = Math.min(160, window.innerHeight * 0.24)
  let nextActiveId = flatLinks.value[0]!.id
  let lastHeadingTop = Number.POSITIVE_INFINITY

  for (const item of flatLinks.value) {
    const heading = document.getElementById(item.id)
    if (!heading) continue
    const top = heading.getBoundingClientRect().top
    lastHeadingTop = top
    if (top <= activationOffset) {
      nextActiveId = item.id
    }
  }

  // Activate the last section when scrolled to the bottom of a long article.
  const atPageBottom =
    window.scrollY > 40 &&
    window.innerHeight + window.scrollY >=
      document.documentElement.scrollHeight - 24
  if (atPageBottom && lastHeadingTop < window.innerHeight) {
    nextActiveId = flatLinks.value[flatLinks.value.length - 1]!.id
  }

  activeId.value = nextActiveId
}

function scheduleSyncActiveHeading() {
  if (isScrollLocked) {
    scheduleUnlockScrollSpy()
    return
  }
  if (scrollRaf) return
  scrollRaf = window.requestAnimationFrame(() => {
    scrollRaf = 0
    syncActiveHeading()
  })
}

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches
}

function navigateToHeading(id: string) {
  activeId.value = id
  isScrollLocked = true
  scheduleUnlockScrollSpy()

  const target = document.getElementById(id)
  if (!target) return

  target.scrollIntoView({
    behavior: prefersReducedMotion() ? "auto" : "smooth",
    block: "start",
  })

  if (window.location.hash !== `#${id}`) {
    history.replaceState(history.state, "", `#${id}`)
  }
}

function openDrawer() {
  isDrawerOpen.value = true
}

function handleSheetClosed(selectedId?: string) {
  isDrawerOpen.value = false
  if (selectedId) {
    navigateToHeading(selectedId)
  }
}

function handleDesktopMediaChange(event: MediaQueryListEvent) {
  if (event.matches && isDrawerOpen.value) {
    if (sheetComponentRef.value) {
      sheetComponentRef.value.dismiss()
    } else {
      isDrawerOpen.value = false
    }
  }
}

watch(
  () => flatLinks.value[0]?.id,
  (firstId) => {
    if (!flatLinks.value.some((item) => item.id === activeId.value)) {
      activeId.value = firstId ?? ""
    }
  },
)

watch(
  activeId,
  (id) => {
    const list = desktopListRef.value
    if (!list || !id || list.scrollHeight <= list.clientHeight + 1) return
    const link = list.querySelector<HTMLAnchorElement>(
      `[data-toc-id="${CSS.escape(id)}"]`,
    )
    if (!link) return
    const listRect = list.getBoundingClientRect()
    const linkRect = link.getBoundingClientRect()
    const pad = 12
    if (linkRect.top < listRect.top + pad) {
      list.scrollTo({
        top: Math.max(0, list.scrollTop + (linkRect.top - listRect.top - pad)),
        behavior: prefersReducedMotion() ? "auto" : "smooth",
      })
    } else if (linkRect.bottom > listRect.bottom - pad) {
      list.scrollTo({
        top: list.scrollTop + (linkRect.bottom - listRect.bottom + pad),
        behavior: prefersReducedMotion() ? "auto" : "smooth",
      })
    }
  },
  { flush: "post" },
)

onMounted(() => {
  if (!shouldRender.value) return

  const hashId = decodeURIComponent(window.location.hash.replace(/^#/, ""))
  if (hashId && flatLinks.value.some((item) => item.id === hashId)) {
    activeId.value = hashId
  } else {
    syncActiveHeading()
  }

  window.addEventListener("scroll", scheduleSyncActiveHeading, {
    passive: true,
  })
  window.addEventListener("resize", scheduleSyncActiveHeading, {
    passive: true,
  })
  window.addEventListener("wheel", unlockScrollSpy, { passive: true })
  window.addEventListener("touchstart", unlockScrollSpy, { passive: true })
  window.addEventListener("keydown", handleUserScrollKey)

  desktopMediaQuery = window.matchMedia(DESKTOP_MEDIA_QUERY)
  desktopMediaQuery.addEventListener("change", handleDesktopMediaChange)
})

onBeforeUnmount(() => {
  window.cancelAnimationFrame(scrollRaf)
  window.clearTimeout(scrollLockTimer)
  window.removeEventListener("scroll", scheduleSyncActiveHeading)
  window.removeEventListener("resize", scheduleSyncActiveHeading)
  window.removeEventListener("wheel", unlockScrollSpy)
  window.removeEventListener("touchstart", unlockScrollSpy)
  window.removeEventListener("keydown", handleUserScrollKey)
  desktopMediaQuery?.removeEventListener("change", handleDesktopMediaChange)
})
</script>

<template>
  <template v-if="shouldRender">
    <!-- Desktop right-margin TOC (>= 1280px): left-aligned pencil ticks + right titles -->
    <div class="post-toc-desktop-track hidden xl:block print:hidden">
      <nav class="post-toc-desktop-nav" aria-label="文章目录">
        <ol ref="desktopList" class="post-toc-list scrollbar-thin">
          <li v-for="section in links" :key="section.id" class="post-toc-group">
            <a
              :href="`#${section.id}`"
              :data-toc-id="section.id"
              :aria-current="activeId === section.id ? 'location' : undefined"
              :class="[
                'post-toc-link doodle-focus-host depth-2',
                {
                  'is-active': activeId === section.id,
                  'is-parent-active':
                    activeParentId === section.id && activeId !== section.id,
                },
              ]"
              @click.prevent="navigateToHeading(section.id)"
            >
              <span class="post-toc-tick-slot" aria-hidden="true">
                <span class="post-toc-tick" />
              </span>
              <span class="post-toc-label">{{ section.text }}</span>
              <DoodleFocusRing :pad-x="4" :pad-y="1" />
            </a>
            <div
              v-if="section.children?.length"
              class="post-toc-sub"
              :class="{ 'is-expanded': activeParentId === section.id }"
              :inert="activeParentId !== section.id"
            >
              <ol class="post-toc-sub-list">
                <li v-for="child in section.children" :key="child.id">
                  <a
                    :href="`#${child.id}`"
                    :data-toc-id="child.id"
                    :aria-current="
                      activeId === child.id ? 'location' : undefined
                    "
                    :class="[
                      'post-toc-link doodle-focus-host depth-3',
                      { 'is-active': activeId === child.id },
                    ]"
                    @click.prevent="navigateToHeading(child.id)"
                  >
                    <span class="post-toc-tick-slot" aria-hidden="true">
                      <span class="post-toc-tick" />
                    </span>
                    <span class="post-toc-label">{{ child.text }}</span>
                    <DoodleFocusRing :pad-x="4" :pad-y="1" />
                  </a>
                </li>
              </ol>
            </div>
          </li>
        </ol>
      </nav>
    </div>

    <!-- Mobile / narrow viewport trigger & lazy Setomi bottom sheet (< 1280px) -->
    <ClientOnly>
      <Teleport to="body">
        <button
          type="button"
          aria-label="打开文章目录"
          title="文章目录"
          aria-haspopup="dialog"
          :aria-expanded="isDrawerOpen"
          :aria-controls="isDrawerOpen ? 'post-toc-drawer' : undefined"
          :data-shifted="props.backToTopVisible"
          class="post-toc-mobile-fab doodle-focus-host fixed right-6 bottom-6 z-40 grid size-11 cursor-pointer place-items-center rounded-full text-(--text-secondary) hover:text-(--text-primary) focus-visible:text-(--text-primary) sm:right-10 sm:bottom-10 xl:hidden print:hidden"
          @click="openDrawer"
        >
          <List :size="20" :stroke-width="2" aria-hidden="true" />
          <DoodleFocusRing :pad-x="0" :pad-y="0" />
        </button>
      </Teleport>

      <PostTocSheet
        v-if="isDrawerOpen"
        ref="tocSheet"
        :items="flatLinks"
        :active-id="activeId"
        :active-parent-id="activeParentId"
        @closed="handleSheetClosed"
      />
    </ClientOnly>
  </template>
</template>

<style scoped>
/* Desktop right-margin track: 1rem outside <article> (~80px from 65ch prose),
   vertically anchored optically above center (26dvh) with >= 11rem bottom clearance. */
.post-toc-desktop-track {
  position: absolute;
  top: 0;
  bottom: 0;
  left: calc(100% + 1rem);
  width: min(15rem, calc(50vw - 25rem));
  padding-top: clamp(0px, calc(26dvh - 9rem), 9rem);
}

.post-toc-desktop-nav {
  position: sticky;
  top: clamp(6rem, 26dvh, 18rem);
  z-index: 5;
  padding-block: 0.25rem;
}

/* Soft edge-less feathered canvas mist (same visual grammar as PostBackToTop) */
.post-toc-desktop-nav::before {
  content: "";
  position: absolute;
  inset: -0.75rem -0.875rem;
  z-index: -1;
  border-radius: 1.5rem;
  background: radial-gradient(
    ellipse 90% 85% at 45% 50%,
    color-mix(in srgb, var(--surface-canvas) 88%, transparent) 48%,
    color-mix(in srgb, var(--surface-canvas) 45%, transparent) 78%,
    transparent 100%
  );
  opacity: 0.72;
  pointer-events: none;
}

.post-toc-desktop-nav:is(:hover, :focus-within)::before {
  opacity: 1;
}

/* Reserve >= 11rem (176px) bottom clearance above DoodleBuddy and BackToTop,
   with 0.375rem vertical padding so DoodleFocusRing and 5px high-contrast outlines never clip. */
.post-toc-list {
  list-style: none;
  margin: 0 -0.5rem;
  padding: 0.375rem 0.5rem;
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  max-height: max(6rem, calc(100dvh - clamp(6rem, 26dvh, 18rem) - 11rem));
  overflow-y: auto;
}

.post-toc-group {
  display: flex;
  flex-direction: column;
}

.post-toc-sub {
  display: grid;
  grid-template-rows: 0fr;
  opacity: 0;
}

.post-toc-sub.is-expanded {
  grid-template-rows: 1fr;
  opacity: 1;
}

.post-toc-sub-list {
  list-style: none;
  margin: 0 -0.5rem;
  padding: 0 0.5rem;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  gap: 0.125rem;
  transform: translateY(-6px);
}

.post-toc-sub.is-expanded .post-toc-sub-list {
  padding-block: 0.375rem;
  transform: translateY(0);
}

.post-toc-link {
  position: relative;
  display: grid;
  grid-template-columns: 1.5rem minmax(0, 1fr);
  align-items: start;
  column-gap: 0.75rem;
  padding-block: 0.1875rem;
  color: var(--text-muted);
  text-decoration: none;
}

.post-toc-link:is(:hover, :focus-visible, .is-active, .is-parent-active) {
  color: var(--text-primary);
}

/* Left-aligned pencil ticks anchored to line 1 center;
   h3 indents inward as a clear nested child under its parent h2. */
.post-toc-tick-slot {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  font-size: 0.8125rem;
  height: 1.45em;
}

.depth-3 .post-toc-tick-slot {
  padding-left: 0.5rem;
  font-size: 0.75rem;
}

.post-toc-tick {
  display: block;
  height: 2px;
  border-radius: 9999px;
  background: var(--text-muted);
  opacity: 0.36;
}

.depth-2 .post-toc-tick {
  width: 1rem;
}

.depth-3 .post-toc-tick {
  width: 0.5rem;
  height: 1.5px;
  opacity: 0.3;
}

.post-toc-link:is(:hover, :focus-visible) .post-toc-tick {
  opacity: 0.76;
}

.depth-2:is(.is-active, .is-parent-active) .post-toc-tick {
  width: 1.375rem;
  background: var(--doodle-orange);
  opacity: 1;
}

.depth-3.is-active .post-toc-tick {
  width: 0.875rem;
  height: 2px;
  background: var(--doodle-orange);
  opacity: 1;
}

.post-toc-label {
  display: block;
  font-size: 0.8125rem;
  line-height: 1.45;
  white-space: normal;
  overflow-wrap: break-word;
  text-wrap: pretty;
  opacity: 0.44;
}

.depth-3 .post-toc-label {
  padding-left: 0.5rem;
  font-size: 0.75rem;
}

.post-toc-link.is-parent-active .post-toc-label {
  opacity: 0.86;
}

.post-toc-link.is-active .post-toc-label {
  opacity: 0.96;
}

.post-toc-desktop-nav:is(:hover, :focus-within) .post-toc-label {
  opacity: 0.78;
}

.post-toc-desktop-nav:is(:hover, :focus-within)
  .post-toc-link:is(:hover, :focus-visible, .is-active, .is-parent-active)
  .post-toc-label {
  opacity: 1;
}

/* Mobile floating button (same feathered paper backdrop as PostBackToTop) */
.post-toc-mobile-fab {
  background: radial-gradient(
    circle,
    var(--surface-canvas) 54%,
    color-mix(in srgb, var(--surface-canvas) 82%, transparent) 76%,
    transparent 100%
  );
  transform: translateY(0);
}

.post-toc-mobile-fab[data-shifted="true"] {
  transform: translateY(-3.25rem);
}

@media (prefers-reduced-motion: no-preference) {
  .post-toc-desktop-nav {
    --toc-ease-silky: cubic-bezier(0.16, 1, 0.3, 1);
    animation: faded-in 400ms 240ms both;
  }

  .post-toc-desktop-nav::before {
    transition: opacity 520ms ease-out;
  }

  .post-toc-sub {
    transition:
      grid-template-rows 620ms var(--toc-ease-silky),
      opacity 500ms ease-out;
  }

  .post-toc-sub-list {
    transition:
      transform 620ms var(--toc-ease-silky),
      padding-block 620ms var(--toc-ease-silky);
  }

  .post-toc-link {
    transition: color 440ms ease-out;
  }

  .post-toc-tick {
    transition:
      width 520ms cubic-bezier(0.16, 1, 0.3, 1),
      background-color 440ms ease-out,
      opacity 440ms ease-out;
  }

  .post-toc-label {
    transition:
      opacity 480ms ease-out,
      color 440ms ease-out;
  }

  /* Wait briefly for BackToTop fade-out before sliding back down so icons do not ghost. */
  .post-toc-mobile-fab {
    transition: transform 360ms cubic-bezier(0.16, 1, 0.3, 1) 100ms;
  }

  .post-toc-mobile-fab[data-shifted="true"] {
    transition: transform 360ms cubic-bezier(0.16, 1, 0.3, 1) 0ms;
  }
}

@media (prefers-contrast: more) {
  .post-toc-label {
    opacity: 1;
  }

  .post-toc-tick {
    opacity: 0.8;
  }
}
</style>
