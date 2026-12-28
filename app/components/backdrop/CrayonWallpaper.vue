<script setup lang="ts">
import {
  nextTick,
  onBeforeUnmount,
  onMounted,
  shallowRef,
  useTemplateRef,
  watch,
} from "vue"
import { useBackdropMotion } from "~/composables/useBackdropMotion"
import { wallpaperTileSize, wallpaperTileUrl } from "./wallpaper-tile"

const tileUrl = shallowRef("")
const pencilRef = useTemplateRef<HTMLDivElement>("pencil")
const spotRef = useTemplateRef<HTMLDivElement>("spot")
const isResting = shallowRef(false)
const { isStatic, prefersReducedMotion } = useBackdropMotion()

const wanderAfterIdle = 1800
const restAfterIdle = 30_000
const fadeOutDuration = 600
const spotRadius = 200
const driftDuration = 96_000
let frame = 0
let staticRestTimer: number | undefined
let lastMove = Number.NEGATIVE_INFINITY
let isUnmounted = false
let cleanup = () => {}

const clearStaticRest = () => {
  window.clearTimeout(staticRestTimer)
  staticRestTimer = undefined
}

const rand = (min: number, max: number) => min + Math.random() * (max - min)

function pickWaypoint(fromX: number, fromY: number) {
  const w = window.innerWidth
  const h = window.innerHeight
  const minDist = Math.min(w, h) / 3
  let wx = 0
  let wy = 0
  for (let i = 0; i < 8; i++) {
    wx = rand(0.12, 0.88) * w
    wy = rand(0.16, 0.84) * h
    if (Math.hypot(wx - fromX, wy - fromY) >= minDist) break
  }
  return { x: wx, y: wy, speed: rand(90, 150) }
}

onMounted(async () => {
  isResting.value = !prefersReducedMotion.value && isStatic.value
  tileUrl.value = wallpaperTileUrl()
  await nextTick()
  const pencil = pencilRef.value
  const spot = spotRef.value
  if (isUnmounted || !pencil || !spot) return

  let x = window.innerWidth * 0.7
  let y = window.innerHeight * 0.3
  const pointer = { x, y }
  let drift: Animation | undefined
  let glide: { fx: number; fy: number; start: number; dur: number } | undefined
  let wander:
    | { wp: ReturnType<typeof pickWaypoint>; vx: number; vy: number }
    | undefined
  let lastFrame: number | undefined
  let lastActivity = performance.now()
  let restingSince: number | undefined

  const scheduleStaticRest = () => {
    clearStaticRest()
    staticRestTimer = window.setTimeout(() => {
      staticRestTimer = undefined
      isResting.value = true
    }, restAfterIdle)
  }

  const place = () => {
    const progress =
      (Number(drift?.currentTime ?? 0) % driftDuration) / driftDuration
    const left = x - spotRadius
    const top = y - spotRadius
    spot.style.transform = `translate3d(${left}px, ${top}px, 0)`
    spot.style.maskPosition = `${wallpaperTileSize * (progress - 1) - left}px ${wallpaperTileSize * 2 * (progress - 1) - top}px, 0 0`
    spot.style.backgroundPosition = `${-left}px ${-top}px`
  }

  const stopLoop = () => {
    cancelAnimationFrame(frame)
    frame = 0
    lastFrame = undefined
    wander = undefined
    glide = undefined
  }

  const tick = (time: number) => {
    if (prefersReducedMotion.value || isStatic.value) return stopLoop()
    const dt = Math.min(0.05, (time - (lastFrame ?? time)) / 1000)
    lastFrame = time
    if (time - lastMove > wanderAfterIdle) {
      wander ??= { wp: pickWaypoint(x, y), vx: 0, vy: 0 }
      const { wp } = wander
      const dx = wp.x - x
      const dy = wp.y - y
      const dist = Math.hypot(dx, dy) || 1
      const turn = 1 - Math.exp(-dt / 0.8)
      wander.vx += ((dx / dist) * wp.speed - wander.vx) * turn
      wander.vy += ((dy / dist) * wp.speed - wander.vy) * turn
      x += wander.vx * dt
      y += wander.vy * dt
      if (dist < 80) wander.wp = pickWaypoint(x, y)
    } else if (glide) {
      wander = undefined
      const p = Math.min(1, (time - glide.start) / glide.dur)
      const e = 1 - (1 - p) ** 3
      x = glide.fx + (pointer.x - glide.fx) * e
      y = glide.fy + (pointer.y - glide.fy) * e
      if (p === 1) glide = undefined
    } else {
      wander = undefined
      x = pointer.x
      y = pointer.y
    }
    place()

    if (restingSince === undefined && time - lastActivity > restAfterIdle) {
      restingSince = time
      isResting.value = true
    }
    if (restingSince !== undefined && time - restingSince > fadeOutDuration) {
      frame = 0
      lastFrame = undefined
      return
    }
    frame = requestAnimationFrame(tick)
  }

  const wake = () => {
    if (prefersReducedMotion.value || isStatic.value) return
    lastActivity = performance.now()
    if (restingSince === undefined) return
    restingSince = undefined
    isResting.value = false
    if (!frame) frame = requestAnimationFrame(tick)
  }

  const onPointerMove = (event: PointerEvent) => {
    if (event.pointerType !== "mouse" || prefersReducedMotion.value) return
    const now = performance.now()
    pointer.x = event.clientX
    pointer.y = event.clientY
    if (isStatic.value) {
      x = pointer.x
      y = pointer.y
      lastMove = now
      place()
      isResting.value = false
      scheduleStaticRest()
      return
    }
    wake()
    if (now - lastMove > wanderAfterIdle) {
      const dist = Math.hypot(pointer.x - x, pointer.y - y)
      glide = {
        fx: x,
        fy: y,
        start: now,
        dur: Math.min(700, Math.max(320, dist * 0.9)),
      }
    }
    lastMove = now
  }

  const applyMotionMode = (initial: boolean) => {
    clearStaticRest()
    if (prefersReducedMotion.value) {
      stopLoop()
      drift?.pause()
      x = window.innerWidth * 0.7
      y = window.innerHeight * 0.3
      isResting.value = false
      return place()
    }
    drift ??= pencil.animate(
      [
        { transform: "translate(0, 0)" },
        {
          transform: `translate(${wallpaperTileSize}px, ${wallpaperTileSize * 2}px)`,
        },
      ],
      { duration: driftDuration, iterations: Infinity },
    )
    if (isStatic.value) {
      stopLoop()
      drift.pause()
      restingSince = undefined
      if (initial) isResting.value = true
      else if (!isResting.value) scheduleStaticRest()
      return place()
    }
    drift.play()
    restingSince = undefined
    lastActivity = performance.now()
    isResting.value = false
    place()
    if (!frame) frame = requestAnimationFrame(tick)
  }

  applyMotionMode(true)
  const stopWatch = watch([isStatic, prefersReducedMotion], () =>
    applyMotionMode(false),
  )
  addEventListener("pointermove", onPointerMove, { passive: true })
  addEventListener("pointerdown", wake, { passive: true })
  addEventListener("scroll", wake, { passive: true })
  cleanup = () => {
    stopWatch()
    clearStaticRest()
    removeEventListener("pointermove", onPointerMove)
    removeEventListener("pointerdown", wake)
    removeEventListener("scroll", wake)
    stopLoop()
    drift?.cancel()
  }
})

onBeforeUnmount(() => {
  isUnmounted = true
  cleanup()
})
</script>

<template>
  <div
    class="crayon-wallpaper pointer-events-none fixed inset-0 overflow-hidden"
    aria-hidden="true"
    :style="{
      '--tile': tileUrl,
      '--tile-size': `${wallpaperTileSize}px`,
      '--spot-radius': `${spotRadius}px`,
    }"
  >
    <template v-if="tileUrl">
      <div
        ref="pencil"
        class="pencil absolute right-0 bottom-0 opacity-[0.22] will-change-transform"
      />
      <div
        ref="spot"
        class="crayon-spot absolute top-0 left-0 will-change-transform"
        :class="{ 'opacity-0': isResting }"
      />
    </template>
  </div>
</template>

<style scoped>
.crayon-wallpaper {
  mask-image: linear-gradient(
    to right,
    black,
    rgb(0 0 0 / 0.3) calc(50% - 20rem),
    rgb(0 0 0 / 0.3) calc(50% + 20rem),
    black
  );
}

.pencil {
  top: calc(var(--tile-size) * -2);
  left: calc(var(--tile-size) * -1);
  background: var(--text-muted);
  mask-image: var(--tile);
  mask-size: var(--tile-size) var(--tile-size);
}

.crayon-spot {
  width: calc(var(--spot-radius) * 2);
  height: calc(var(--spot-radius) * 2);
  background: linear-gradient(
      125deg,
      var(--doodle-yellow),
      var(--doodle-orange) 22%,
      var(--doodle-pink) 40%,
      var(--doodle-purple) 58%,
      var(--doodle-blue) 76%,
      var(--doodle-green)
    )
    0 0 / 100vw 100vh no-repeat;
  mask-image:
    var(--tile), radial-gradient(closest-side, black 45%, transparent 100%);
  mask-size:
    var(--tile-size) var(--tile-size),
    100% 100%;
  mask-repeat: repeat, no-repeat;
  mask-composite: intersect;
  transition: opacity 600ms ease;
}

@media (prefers-reduced-motion: no-preference) {
  .crayon-wallpaper {
    animation: faded-in 1.2s ease 300ms both;
  }
}
</style>
