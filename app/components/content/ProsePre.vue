<script setup lang="ts">
import { Check, Copy } from "@lucide/vue"
import { onBeforeUnmount, shallowRef, useTemplateRef } from "vue"
import DoodleFocusRing from "~/components/doodle/DoodleFocusRing.vue"
import PostMermaidDiagram from "~/components/posts/PostMermaidDiagram.vue"

const props = defineProps<{
  code?: string
  language?: string | null
  filename?: string | null
  highlights?: number[]
  meta?: string | null
  class?: string | null
}>()

const preRef = useTemplateRef<HTMLPreElement>("preRef")
const isCopied = shallowRef(false)
let resetTimer: number | undefined

async function copyCode() {
  const raw = props.code ?? preRef.value?.textContent ?? ""
  // Strip the single synthetic trailing newline added by @nuxtjs/mdc code handlers.
  const text = raw.replace(/\n$/, "")
  if (!text) return
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
    } else {
      const previousFocus =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null
      const area = document.createElement("textarea")
      area.value = text
      area.setAttribute("readonly", "")
      area.style.position = "fixed"
      area.style.opacity = "0"
      document.body.append(area)
      area.select()
      const copied = document.execCommand("copy")
      area.remove()
      previousFocus?.focus({ preventScroll: true })
      if (!copied) return
    }
    isCopied.value = true
    window.clearTimeout(resetTimer)
    resetTimer = window.setTimeout(() => {
      isCopied.value = false
      resetTimer = undefined
    }, 1800)
  } catch {
    // Ignore clipboard permission failures in restricted contexts.
  }
}

onBeforeUnmount(() => window.clearTimeout(resetTimer))
</script>

<template>
  <PostMermaidDiagram v-if="language === 'mermaid'" :source="code ?? ''" />
  <div v-else class="code-block relative">
    <pre
      ref="preRef"
      class="scrollbar-thin"
      :class="$props.class"
    ><slot /></pre>
    <button
      type="button"
      class="code-copy-button doodle-focus-host absolute top-2 right-2 grid size-9 cursor-pointer place-items-center rounded-(--radius-xs) text-(--text-muted) hover:text-(--text-primary) focus-visible:text-(--text-primary)"
      :data-copied="isCopied ? '' : undefined"
      :aria-label="isCopied ? '已复制' : '复制代码'"
      :title="isCopied ? '已复制' : '复制代码'"
      @click="copyCode"
    >
      <span class="grid" aria-hidden="true">
        <Copy :size="16" :stroke-width="2" class="swap-icon copy-icon" />
        <Check :size="16" :stroke-width="2" class="swap-icon check-icon" />
      </span>
      <DoodleFocusRing :pad-x="0" :pad-y="0" />
    </button>
    <span class="sr-only" aria-live="polite">{{
      isCopied ? "已复制" : ""
    }}</span>
  </div>
</template>

<style>
pre code .line {
  display: block;
}
</style>

<style scoped>
.code-copy-button {
  background: color-mix(in srgb, var(--surface-elevated) 88%, transparent);
  opacity: 0.78;
}

.code-copy-button::after {
  position: absolute;
  inset: -4px;
  content: "";
}

.code-copy-button:not([data-copied]) .copy-icon,
.code-copy-button[data-copied] .check-icon {
  opacity: 1;
  rotate: 0deg;
  scale: 1;
}

.code-copy-button:focus-visible,
.code-copy-button[data-copied] {
  opacity: 1;
}

.code-copy-button[data-copied] {
  color: var(--text-primary);
}

@media (hover: hover) and (pointer: fine) {
  .code-copy-button {
    opacity: 0;
  }

  .code-block:is(:hover, :focus-within) .code-copy-button,
  .code-copy-button[data-copied] {
    opacity: 1;
  }
}

@media (prefers-reduced-motion: no-preference) {
  .code-copy-button {
    transition:
      opacity 160ms ease-out,
      color 140ms ease-out;
  }

  .code-copy-button .swap-icon {
    transition:
      opacity 160ms ease-out,
      rotate 420ms var(--ease-sticker),
      scale 420ms var(--ease-sticker);
  }
}
</style>
