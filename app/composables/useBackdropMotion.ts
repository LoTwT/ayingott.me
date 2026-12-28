import { computed, onBeforeUnmount, onMounted } from "vue"
import { useState } from "#imports"

export type BackdropMotion = "animated" | "static"
export const backdropMotionStorageKey = "ayingott-backdrop-motion"

let activeConsumers = 0
let reducedMotionQuery: MediaQueryList | undefined
let onStorageEvent: ((event: StorageEvent) => void) | undefined
let onReducedMotionChange: ((event: MediaQueryListEvent) => void) | undefined

export function parseBackdropMotion(
  value: string | null | undefined,
): BackdropMotion {
  return value === "static" ? "static" : "animated"
}

export function resolveStorageBackdropMotion(
  event: Pick<StorageEvent, "key" | "newValue">,
): BackdropMotion | undefined {
  // localStorage.clear() emits key === null, resetting motion back to "animated".
  if (event.key !== null && event.key !== backdropMotionStorageKey) {
    return undefined
  }
  return parseBackdropMotion(event.key === null ? null : event.newValue)
}

function readStoredMotion(): BackdropMotion {
  try {
    return parseBackdropMotion(localStorage.getItem(backdropMotionStorageKey))
  } catch {
    return parseBackdropMotion(document.documentElement.dataset.backdropMotion)
  }
}

export function useBackdropMotion() {
  const motion = useState<BackdropMotion>("backdrop-motion", () => "animated")
  const isReady = useState("backdrop-motion-ready", () => false)
  const prefersReducedMotion = useState(
    "backdrop-prefers-reduced-motion",
    () => false,
  )
  const isStatic = computed(() => motion.value === "static")

  function apply(value: BackdropMotion) {
    motion.value = value
    document.documentElement.dataset.backdropMotion = value
  }

  function setBackdropMotion(value: BackdropMotion) {
    motion.value = value
    if (!import.meta.client) return
    try {
      localStorage.setItem(backdropMotionStorageKey, value)
    } catch {
      // Ignore restricted storage contexts; session state still updates.
    }
    document.documentElement.dataset.backdropMotion = value
  }

  function toggleBackdropMotion() {
    if (!prefersReducedMotion.value) {
      setBackdropMotion(isStatic.value ? "animated" : "static")
    }
  }

  let isMounted = false
  onMounted(() => {
    isMounted = true
    if (!isReady.value) apply(readStoredMotion())
    reducedMotionQuery ??= matchMedia("(prefers-reduced-motion: reduce)")
    prefersReducedMotion.value = reducedMotionQuery.matches
    isReady.value = true

    if (activeConsumers++ === 0) {
      onStorageEvent = (event) => {
        const next = resolveStorageBackdropMotion(event)
        if (next) apply(next)
      }
      onReducedMotionChange = (event) => {
        prefersReducedMotion.value = event.matches
      }
      addEventListener("storage", onStorageEvent)
      reducedMotionQuery.addEventListener("change", onReducedMotionChange)
    }
  })

  onBeforeUnmount(() => {
    if (!import.meta.client || !isMounted || activeConsumers === 0) return
    isMounted = false
    if (--activeConsumers === 0) {
      if (onStorageEvent) removeEventListener("storage", onStorageEvent)
      if (reducedMotionQuery && onReducedMotionChange) {
        reducedMotionQuery.removeEventListener("change", onReducedMotionChange)
      }
      onStorageEvent = undefined
      onReducedMotionChange = undefined
      reducedMotionQuery = undefined
    }
  })

  return {
    motion,
    isStatic,
    isReady,
    prefersReducedMotion,
    setBackdropMotion,
    toggleBackdropMotion,
  }
}
