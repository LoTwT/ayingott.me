<script setup lang="ts">
import "@setomi/vue/style.css"
import { X } from "@lucide/vue"
import { Sheet, SheetScroll } from "@setomi/vue"
import { computed, nextTick, onMounted, useTemplateRef } from "vue"
import { useColorMode } from "#imports"
import DoodleFocusRing from "~/components/doodle/DoodleFocusRing.vue"

export interface FlatTocItem {
  id: string
  depth: number
  text: string
  parentId: string
}

const props = defineProps<{
  items: readonly FlatTocItem[]
  activeId: string
  activeParentId: string
}>()

const emit = defineEmits<{
  closed: [selectedId?: string]
}>()

const colorMode = useColorMode()
const sheetRef = useTemplateRef<{ dismiss: () => void }>("sheet")
const scrollNavRef = useTemplateRef<HTMLElement>("scrollNav")

const sheetColorScheme = computed<"light" | "dark">(() =>
  colorMode.value === "dark" ? "dark" : "light",
)

let pendingTargetId: string | undefined

function handleSelect(id: string, close: () => void) {
  pendingTargetId = id
  close()
}

function handleSheetClosed() {
  const targetId = pendingTargetId
  pendingTargetId = undefined
  emit("closed", targetId)
}

function dismiss() {
  sheetRef.value?.dismiss()
}

defineExpose({ dismiss })

onMounted(() => {
  void nextTick(() => {
    const activeLink = scrollNavRef.value?.querySelector<HTMLAnchorElement>(
      `[data-toc-id="${CSS.escape(props.activeId)}"]`,
    )
    activeLink?.scrollIntoView({ block: "nearest" })
  })
})
</script>

<template>
  <Sheet
    id="post-toc-drawer"
    ref="sheet"
    label="文章目录"
    :detents="['fit']"
    placement="attached"
    width="stretch"
    :max-width="640"
    :grabber="false"
    :frosted="false"
    background="var(--surface-canvas)"
    :color-scheme="sheetColorScheme"
    :z-index="50"
    class="post-toc-setomi-layer xl:hidden print:hidden"
    @close="handleSheetClosed"
  >
    <template #default="{ close }">
      <div class="flex justify-center pt-1 pb-1" aria-hidden="true">
        <span class="h-1 w-9 rounded-full bg-(--border-subtle)" />
      </div>
      <div
        class="flex items-center justify-between px-2 pt-1 pb-1 text-(--text-primary) sm:px-4"
      >
        <span class="text-xs tracking-wide text-(--text-muted)"> 目录 </span>
        <button
          type="button"
          aria-label="关闭文章目录"
          title="关闭文章目录"
          class="doodle-focus-host relative -mr-2.5 grid size-11 cursor-pointer place-items-center rounded-full text-(--text-secondary) hover:text-(--text-primary) focus-visible:text-(--text-primary)"
          @click="close"
        >
          <X :size="18" :stroke-width="2" aria-hidden="true" />
          <DoodleFocusRing :pad-x="0" :pad-y="0" />
        </button>
      </div>
      <SheetScroll class="post-toc-sheet-scroll px-2 pb-4 sm:px-4">
        <nav ref="scrollNav">
          <ol class="flex flex-col gap-0.5 py-1">
            <li v-for="item in props.items" :key="item.id">
              <a
                :href="`#${item.id}`"
                :data-toc-id="item.id"
                :aria-current="
                  props.activeId === item.id ? 'location' : undefined
                "
                :class="[
                  'post-toc-drawer-link doodle-focus-host relative',
                  `depth-${item.depth}`,
                  {
                    'is-active': props.activeId === item.id,
                    'is-parent-active':
                      item.depth === 2 &&
                      props.activeParentId === item.id &&
                      props.activeId !== item.id,
                  },
                ]"
                @click.prevent="handleSelect(item.id, close)"
              >
                <span class="post-toc-tick-slot" aria-hidden="true">
                  <span class="post-toc-tick" />
                </span>
                <span class="post-toc-drawer-label">{{ item.text }}</span>
                <DoodleFocusRing :pad-x="0" :pad-y="0" />
              </a>
            </li>
          </ol>
        </nav>
      </SheetScroll>
    </template>
  </Sheet>
</template>

<style scoped>
.post-toc-sheet-scroll {
  max-height: min(62dvh, 28rem);
}

.post-toc-drawer-link {
  display: grid;
  grid-template-columns: 1.5rem minmax(0, 1fr);
  align-items: start;
  column-gap: 0.75rem;
  min-height: 2.75rem;
  margin-inline: -0.5rem;
  padding: 0.625rem 0.5rem;
  color: var(--text-secondary);
  text-decoration: none;
}

.post-toc-drawer-link.depth-3 {
  color: var(--text-muted);
}

.post-toc-drawer-link:is(
  :hover,
  :focus-visible,
  .is-active,
  .is-parent-active
) {
  color: var(--text-primary);
}

.post-toc-tick-slot {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  font-size: 0.9375rem;
  height: 1.45em;
}

.depth-3 .post-toc-tick-slot {
  padding-left: 0.5rem;
  font-size: 0.875rem;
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

.post-toc-drawer-link:is(:hover, :focus-visible) .post-toc-tick {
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

.post-toc-drawer-label {
  font-size: 0.9375rem;
  line-height: 1.45;
  text-wrap: pretty;
}

.depth-3 .post-toc-drawer-label {
  padding-left: 0.5rem;
  font-size: 0.875rem;
}

@media (prefers-reduced-motion: no-preference) {
  .post-toc-drawer-link {
    transition: color 360ms ease-out;
  }

  .post-toc-tick {
    transition:
      width 420ms cubic-bezier(0.16, 1, 0.3, 1),
      background-color 360ms ease-out,
      opacity 360ms ease-out;
  }
}

@media (prefers-contrast: more) {
  .post-toc-tick {
    opacity: 0.8;
  }
}
</style>
