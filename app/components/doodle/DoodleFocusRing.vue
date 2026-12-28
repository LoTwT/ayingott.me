<script setup lang="ts">
import { onBeforeUnmount, onMounted, shallowRef, watch } from "vue"

const props = withDefaults(
  defineProps<{
    padX?: number
    padY?: number
    width?: number
  }>(),
  {
    padX: 0,
    padY: 0,
    width: undefined,
  },
)

const svgRef = shallowRef<SVGSVGElement | null>(null)
const isReady = shallowRef(false)
const boxWidth = shallowRef(48)
const boxHeight = shallowRef(48)
const offsetX = shallowRef(0)
const offsetY = shallowRef(0)
const pathData = shallowRef(buildBottomClockwiseOval(48, 48))

function formatCoord(n: number): string {
  return n.toFixed(1)
}

// Generate a uniform-stroke, bottom-start clockwise, bottom-crossing hand-drawn oval
// sized to the exact CSS pixel box so arbitrary aspect ratios never distort stroke width.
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
  const ratio = uw / uh

  if (ratio <= 1.9) {
    const sx = cx + uw * 0.1
    const sy = y1 - 0.3
    const ex = cx - uw * 0.12
    const ey = y1 - 1.6
    return [
      `M ${formatCoord(sx)} ${formatCoord(sy)}`,
      `C ${formatCoord(cx - uw * 0.24)} ${formatCoord(y1 + 0.7)}, ${formatCoord(x0 - 0.5)} ${formatCoord(cy + uh * 0.34)}, ${formatCoord(x0 + 0.4)} ${formatCoord(cy + uh * 0.03)}`,
      `C ${formatCoord(x0 + 1.0)} ${formatCoord(cy - uh * 0.31)}, ${formatCoord(cx - uw * 0.29)} ${formatCoord(y0 - 0.5)}, ${formatCoord(cx - uw * 0.02)} ${formatCoord(y0 + 0.4)}`,
      `C ${formatCoord(cx + uw * 0.29)} ${formatCoord(y0 + 0.8)}, ${formatCoord(x1 + 0.5)} ${formatCoord(cy - uh * 0.31)}, ${formatCoord(x1 - 0.4)} ${formatCoord(cy - uh * 0.04)}`,
      `C ${formatCoord(x1 - 0.9)} ${formatCoord(cy + uh * 0.32)}, ${formatCoord(cx + uw * 0.26)} ${formatCoord(y1 + 0.8)}, ${formatCoord(ex)} ${formatCoord(ey)}`,
    ].join(" ")
  }

  const r = Math.min(uh * 0.46, uw * 0.22, 22)
  const overlap = Math.min(uw * 0.09, 18)
  const sx = cx + overlap
  const sy = y1 - 0.2
  const ex = cx - overlap
  const ey = y1 - 1.7

  return [
    `M ${formatCoord(sx)} ${formatCoord(sy)}`,
    `C ${formatCoord(cx - uw * 0.14)} ${formatCoord(y1 + 0.7)}, ${formatCoord(x0 + r + uw * 0.08)} ${formatCoord(y1 - 0.3)}, ${formatCoord(x0 + r)} ${formatCoord(y1 + 0.2)}`,
    `C ${formatCoord(x0 + r * 0.22)} ${formatCoord(y1 + 0.4)}, ${formatCoord(x0 - 0.4)} ${formatCoord(cy + uh * 0.26)}, ${formatCoord(x0 + 0.4)} ${formatCoord(cy + 0.5)}`,
    `C ${formatCoord(x0 + 0.9)} ${formatCoord(cy - uh * 0.26)}, ${formatCoord(x0 + r * 0.26)} ${formatCoord(y0 - 0.2)}, ${formatCoord(x0 + r)} ${formatCoord(y0 + 0.4)}`,
    `C ${formatCoord(cx - uw * 0.16)} ${formatCoord(y0 - 0.6)}, ${formatCoord(cx + uw * 0.16)} ${formatCoord(y0 + 0.8)}, ${formatCoord(x1 - r)} ${formatCoord(y0 + 0.2)}`,
    `C ${formatCoord(x1 - r * 0.24)} ${formatCoord(y0 - 0.2)}, ${formatCoord(x1 + 0.5)} ${formatCoord(cy - uh * 0.26)}, ${formatCoord(x1 - 0.4)} ${formatCoord(cy - 0.5)}`,
    `C ${formatCoord(x1 - 0.9)} ${formatCoord(cy + uh * 0.26)}, ${formatCoord(x1 - r * 0.22)} ${formatCoord(y1 + 0.5)}, ${formatCoord(x1 - r)} ${formatCoord(y1 + 0.1)}`,
    `C ${formatCoord(x1 - r - uw * 0.08)} ${formatCoord(y1 + 0.6)}, ${formatCoord(cx + uw * 0.14)} ${formatCoord(y1 - 0.2)}, ${formatCoord(ex)} ${formatCoord(ey)}`,
  ].join(" ")
}

function readCssPixels(
  styles: CSSStyleDeclaration,
  name: string,
  fallback: number,
): number {
  const raw = styles.getPropertyValue(name).trim()
  if (!raw) return fallback
  const parsed = Number.parseFloat(raw)
  return Number.isFinite(parsed) ? parsed : fallback
}

function syncGeometry() {
  const host = svgRef.value?.parentElement
  if (!host) return

  const measuredWidth =
    props.width && props.width > 1 ? props.width : host.offsetWidth
  const hostHeight = host.offsetHeight
  if (measuredWidth <= 1 || hostHeight <= 1) return

  const styles = getComputedStyle(host)
  const padX = readCssPixels(styles, "--focus-oval-pad-x", props.padX)
  const padY = readCssPixels(styles, "--focus-oval-pad-y", props.padY)

  const w = Math.max(16, Math.round(measuredWidth + padX * 2))
  const h = Math.max(16, Math.round(hostHeight + padY * 2))

  // Offset from padding-box so bordered hosts stay centered around their border-box.
  offsetX.value = -padX - host.clientLeft
  offsetY.value = -padY - host.clientTop
  boxWidth.value = w
  boxHeight.value = h
  pathData.value = buildBottomClockwiseOval(w, h)
  isReady.value = true
}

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
    resizeObserver = new ResizeObserver(() => syncGeometry())
    resizeObserver.observe(host)
  }

  // Re-sync when container queries or hover/focus states alter --focus-oval-pad-*.
  window.addEventListener("resize", syncGeometry, { passive: true })
  host.addEventListener("focus", syncGeometry)
  host.addEventListener("pointerenter", syncGeometry)
  host.addEventListener("pointerleave", syncGeometry)

  document.fonts?.ready.then(() => {
    if (!disposed) syncGeometry()
  })
})

onBeforeUnmount(() => {
  disposed = true
  resizeObserver?.disconnect()
  window.removeEventListener("resize", syncGeometry)
  observedHost?.removeEventListener("focus", syncGeometry)
  observedHost?.removeEventListener("pointerenter", syncGeometry)
  observedHost?.removeEventListener("pointerleave", syncGeometry)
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
