<script setup lang="ts">
import { onBeforeUnmount, onMounted, shallowRef, watch } from "vue"

const props = withDefaults(
  defineProps<{ padX?: number; padY?: number; width?: number }>(),
  { padX: 0, padY: 0, width: undefined },
)

const f = (n: number) => n.toFixed(1)

const svgRef = shallowRef<SVGSVGElement | null>(null)
const isReady = shallowRef(false)
const boxWidth = shallowRef(48)
const boxHeight = shallowRef(48)
const offsetX = shallowRef(0)
const offsetY = shallowRef(0)
const pathData = shallowRef(buildBottomClockwiseOval(48, 48))

// Uniform-stroke, bottom-start clockwise hand-drawn oval sized to exact CSS pixels.
function buildBottomClockwiseOval(w: number, h: number): string {
  const p = 2.4
  const x0 = p
  const x1 = Math.max(p + 8, w - p)
  const y0 = p
  const y1 = Math.max(p + 8, h - p)
  const uw = x1 - x0
  const uh = y1 - y0
  const cx = (x0 + x1) / 2
  const cy = (y0 + y1) / 2

  if (uw / uh <= 1.9) {
    return (
      `M ${f(cx + uw * 0.1)} ${f(y1 - 0.3)}` +
      ` C ${f(cx - uw * 0.24)} ${f(y1 + 0.7)}, ${f(x0 - 0.5)} ${f(cy + uh * 0.34)}, ${f(x0 + 0.4)} ${f(cy + uh * 0.03)}` +
      ` C ${f(x0 + 1)} ${f(cy - uh * 0.31)}, ${f(cx - uw * 0.29)} ${f(y0 - 0.5)}, ${f(cx - uw * 0.02)} ${f(y0 + 0.4)}` +
      ` C ${f(cx + uw * 0.29)} ${f(y0 + 0.8)}, ${f(x1 + 0.5)} ${f(cy - uh * 0.31)}, ${f(x1 - 0.4)} ${f(cy - uh * 0.04)}` +
      ` C ${f(x1 - 0.9)} ${f(cy + uh * 0.32)}, ${f(cx + uw * 0.26)} ${f(y1 + 0.8)}, ${f(cx - uw * 0.12)} ${f(y1 - 1.6)}`
    )
  }

  const r = Math.min(uh * 0.46, uw * 0.22, 22)
  const ov = Math.min(uw * 0.09, 18)
  return (
    `M ${f(cx + ov)} ${f(y1 - 0.2)}` +
    ` C ${f(cx - uw * 0.14)} ${f(y1 + 0.7)}, ${f(x0 + r + uw * 0.08)} ${f(y1 - 0.3)}, ${f(x0 + r)} ${f(y1 + 0.2)}` +
    ` C ${f(x0 + r * 0.22)} ${f(y1 + 0.4)}, ${f(x0 - 0.4)} ${f(cy + uh * 0.26)}, ${f(x0 + 0.4)} ${f(cy + 0.5)}` +
    ` C ${f(x0 + 0.9)} ${f(cy - uh * 0.26)}, ${f(x0 + r * 0.26)} ${f(y0 - 0.2)}, ${f(x0 + r)} ${f(y0 + 0.4)}` +
    ` C ${f(cx - uw * 0.16)} ${f(y0 - 0.6)}, ${f(cx + uw * 0.16)} ${f(y0 + 0.8)}, ${f(x1 - r)} ${f(y0 + 0.2)}` +
    ` C ${f(x1 - r * 0.24)} ${f(y0 - 0.2)}, ${f(x1 + 0.5)} ${f(cy - uh * 0.26)}, ${f(x1 - 0.4)} ${f(cy - 0.5)}` +
    ` C ${f(x1 - 0.9)} ${f(cy + uh * 0.26)}, ${f(x1 - r * 0.22)} ${f(y1 + 0.5)}, ${f(x1 - r)} ${f(y1 + 0.1)}` +
    ` C ${f(x1 - r - uw * 0.08)} ${f(y1 + 0.6)}, ${f(cx + uw * 0.14)} ${f(y1 - 0.2)}, ${f(cx - ov)} ${f(y1 - 1.7)}`
  )
}

function readCssPx(
  styles: CSSStyleDeclaration,
  name: string,
  fallback: number,
) {
  const parsed = Number.parseFloat(styles.getPropertyValue(name))
  return Number.isFinite(parsed) ? parsed : fallback
}

function syncGeometry() {
  const host = svgRef.value?.parentElement
  if (!host) return
  const mw = props.width && props.width > 1 ? props.width : host.offsetWidth
  if (mw <= 1 || host.offsetHeight <= 1) return
  const styles = getComputedStyle(host)
  const padX = readCssPx(styles, "--focus-oval-pad-x", props.padX)
  const padY = readCssPx(styles, "--focus-oval-pad-y", props.padY)
  const w = Math.max(16, Math.round(mw + padX * 2))
  const h = Math.max(16, Math.round(host.offsetHeight + padY * 2))
  offsetX.value = -padX - host.clientLeft
  offsetY.value = -padY - host.clientTop
  boxWidth.value = w
  boxHeight.value = h
  pathData.value = buildBottomClockwiseOval(w, h)
  isReady.value = true
}

const hostEvents = ["focus", "pointerenter", "pointerleave"] as const
let resizeObserver: ResizeObserver | undefined
let observedHost: HTMLElement | null = null
let disposed = false

watch(() => [props.padX, props.padY, props.width], syncGeometry)

onMounted(() => {
  const host = svgRef.value?.parentElement
  if (!host) return
  observedHost = host
  syncGeometry()
  if (typeof ResizeObserver !== "undefined") {
    resizeObserver = new ResizeObserver(syncGeometry)
    resizeObserver.observe(host)
  }
  window.addEventListener("resize", syncGeometry, { passive: true })
  for (const ev of hostEvents) host.addEventListener(ev, syncGeometry)
  document.fonts?.ready.then(() => {
    if (!disposed) syncGeometry()
  })
})

onBeforeUnmount(() => {
  disposed = true
  resizeObserver?.disconnect()
  window.removeEventListener("resize", syncGeometry)
  for (const ev of hostEvents)
    observedHost?.removeEventListener(ev, syncGeometry)
})
</script>

<template>
  <svg
    ref="svgRef"
    class="doodle doodle-focus-ring"
    :viewBox="`0 0 ${boxWidth} ${boxHeight}`"
    :style="{
      top: `${offsetY}px`,
      left: `${offsetX}px`,
      width: `${boxWidth}px`,
      height: `${boxHeight}px`,
      visibility: isReady ? undefined : 'hidden',
    }"
    aria-hidden="true"
    focusable="false"
  >
    <path pathLength="1" :d="pathData" />
  </svg>
</template>
