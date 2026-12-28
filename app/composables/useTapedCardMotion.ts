import { onBeforeUnmount, onMounted } from "vue"

interface CardPointer {
  stage: HTMLElement
  clientX: number
  clientY: number
}

const pointerProps = [
  "--pointer-lift",
  "--pointer-pitch",
  "--pointer-yaw",
  "--pointer-turn",
] as const

export interface TapedCardGeometry {
  dx: number
  dy: number
  width: number
  height: number
  matrix: { a: number; b: number; c: number; d: number }
  anchorX: number
  restingTurn: number
}

// Pure pose math guarded against NaN/degenerate geometry (fixes CE-8).
export function computeTapedCardPose(g: TapedCardGeometry) {
  if (!(g.width > 0) || !(g.height > 0)) return undefined
  const x = Math.min(
    g.width,
    Math.max(0, g.matrix.a * g.dx + g.matrix.b * g.dy + g.width / 2),
  )
  const y = Math.min(
    g.height,
    Math.max(0, g.matrix.c * g.dx + g.matrix.d * g.dy + g.height / 2),
  )
  const anchorX = Number.isFinite(g.anchorX) ? g.anchorX : g.width / 2
  const restingTurn = Number.isFinite(g.restingTurn) ? g.restingTurn : 0
  const horiz = Math.max(anchorX, g.width - anchorX) || 1
  const down = y / g.height
  const across = (x - anchorX) / horiz
  const reach = Math.min(
    1,
    Math.hypot(x - anchorX, y) / Math.hypot(horiz, g.height),
  )
  return {
    lift: 0.35 + 0.65 * reach,
    pitch: 0.84 + 2 * down,
    yaw: -3 * across * (0.35 + 0.65 * down),
    turn: 0.35 * restingTurn + 1.5 * across * (0.3 + 0.7 * down),
  }
}

export function useTapedCardMotion() {
  let motionAllowed: MediaQueryList | undefined
  let pointer: CardPointer | undefined
  let frame = 0
  let followTimer = 0

  function resetCardPointer() {
    cancelAnimationFrame(frame)
    window.clearTimeout(followTimer)
    frame = 0
    followTimer = 0
    if (pointer) {
      for (const prop of pointerProps) pointer.stage.style.removeProperty(prop)
      delete pointer.stage.dataset.pointerFollowing
      pointer = undefined
    }
  }

  function updateCardPose({ stage, clientX, clientY }: CardPointer) {
    const paper = stage.querySelector<HTMLElement>(".preview-paper")
    if (!paper) return
    const bounds = stage.getBoundingClientRect()
    const style = getComputedStyle(stage)
    const pose = computeTapedCardPose({
      dx: clientX - bounds.x - bounds.width / 2,
      dy: clientY - bounds.y - bounds.height / 2,
      width: Number.parseFloat(style.width),
      height: Number.parseFloat(style.height),
      matrix: new DOMMatrixReadOnly(
        style.transform === "none" ? undefined : style.transform,
      ),
      anchorX: Number.parseFloat(getComputedStyle(paper).transformOrigin),
      restingTurn: Number.parseFloat(
        style.getPropertyValue("--paper-hover-turn"),
      ),
    })
    if (!pose) return
    stage.style.setProperty("--pointer-lift", String(pose.lift))
    stage.style.setProperty("--pointer-pitch", `${pose.pitch}deg`)
    stage.style.setProperty("--pointer-yaw", `${pose.yaw}deg`)
    stage.style.setProperty("--pointer-turn", `${pose.turn}deg`)
  }

  function trackCardPointer(event: PointerEvent) {
    if (event.pointerType !== "mouse" || !motionAllowed?.matches) return
    const stage = event.currentTarget
    if (!(stage instanceof HTMLElement)) return
    if (pointer && pointer.stage !== stage) resetCardPointer()
    pointer = { stage, clientX: event.clientX, clientY: event.clientY }
    if (event.type === "pointerenter") {
      updateCardPose(pointer)
      followTimer = window.setTimeout(() => {
        followTimer = 0
        if (pointer?.stage === stage && motionAllowed?.matches) {
          stage.dataset.pointerFollowing = ""
        }
      }, 220)
      return
    }
    if (!frame) {
      frame = requestAnimationFrame(() => {
        frame = 0
        if (pointer && motionAllowed?.matches) updateCardPose(pointer)
      })
    }
  }

  onMounted(() => {
    motionAllowed = matchMedia(
      "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)",
    )
    motionAllowed.addEventListener("change", resetCardPointer)
  })

  onBeforeUnmount(() => {
    resetCardPointer()
    motionAllowed?.removeEventListener("change", resetCardPointer)
  })

  return { trackCardPointer, resetCardPointer }
}
