<script setup lang="ts">
import {
  onBeforeUnmount,
  onMounted,
  shallowRef,
  useId,
  useTemplateRef,
  watch,
} from "vue"
import { useColorMode } from "#imports"

const props = defineProps<{ source: string }>()
const colorMode = useColorMode()
const container = useTemplateRef<HTMLDivElement>("container")
const diagramId = `mermaid-${useId()}`
const hasError = shallowRef(false)
let seq = 0
let observer: IntersectionObserver | undefined
let entered = false

async function renderDiagram() {
  const run = ++seq
  const renderId = `${diagramId}-${run}`
  const { default: mermaid } = await import("mermaid")
  mermaid.initialize({
    startOnLoad: false,
    securityLevel: "strict",
    theme: colorMode.value === "dark" ? "dark" : "default",
  })
  try {
    const { svg } = await mermaid.render(renderId, props.source)
    if (run === seq && container.value) {
      hasError.value = false
      container.value.innerHTML = svg
    }
  } catch (error) {
    document.getElementById(`d${renderId}`)?.remove()
    document.getElementById(renderId)?.remove()
    if (run === seq) hasError.value = true
    console.error("Mermaid diagram failed to render", error)
  }
}

watch(
  () => colorMode.value,
  () => {
    if (entered && !hasError.value) void renderDiagram()
  },
)

onMounted(() => {
  observer = new IntersectionObserver(
    ([entry]) => {
      if (!entry?.isIntersecting) return
      observer?.disconnect()
      entered = true
      void renderDiagram()
    },
    { rootMargin: "200px" },
  )
  observer.observe(container.value!)
})

onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <div class="flex h-80 justify-center">
    <pre
      v-if="hasError"
      class="size-full overflow-auto"
    ><code>{{ source }}</code></pre>
    <div
      v-else
      ref="container"
      class="mermaid-canvas flex size-full justify-center"
      role="img"
      aria-label="图表"
    />
  </div>
</template>

<style scoped>
.mermaid-canvas :deep(svg) {
  width: 100%;
  height: 100%;
}
</style>
