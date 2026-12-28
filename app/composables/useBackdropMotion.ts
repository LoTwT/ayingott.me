import { computed, onBeforeUnmount, onMounted } from "vue"
import { useState } from "#imports"

export type BackdropMotion = "animated" | "static"

export const backdropMotionStorageKey = "ayingott-backdrop-motion"

let activeConsumers = 0
let reducedMotionQuery: MediaQueryList | undefined
let onStorageEvent: ((event: StorageEvent) => void) | undefined
let onReducedMotionChange: ((event: MediaQueryListEvent) => void) | undefined

function parseBackdropMotion(value: string | null | undefined): BackdropMotion {
  return value === "static" ? "static" : "animated"
}

function readStoredBackdropMotion(): BackdropMotion {
  try {
    return parseBackdropMotion(
      window.localStorage.getItem(backdropMotionStorageKey),
    )
  } catch {
    return parseBackdropMotion(document.documentElement.dataset.backdropMotion)
  }
}

function writeStoredBackdropMotion(value: BackdropMotion) {
  try {
    window.localStorage.setItem(backdropMotionStorageKey, value)
  } catch {
    // Ignore storage failures in restricted browsing contexts; the session state still updates.
  }
}

function applyBackdropMotionDataset(value: BackdropMotion) {
  document.documentElement.dataset.backdropMotion = value
}

export function useBackdropMotion() {
  const motion = useState<BackdropMotion>("backdrop-motion", () => "animated")
  const isReady = useState<boolean>("backdrop-motion-ready", () => false)
  const prefersReducedMotion = useState<boolean>(
    "backdrop-prefers-reduced-motion",
    () => false,
  )

  const isStatic = computed(() => motion.value === "static")

  function setBackdropMotion(value: BackdropMotion) {
    motion.value = value
    if (!import.meta.client) return
    writeStoredBackdropMotion(value)
    applyBackdropMotionDataset(value)
  }

  function toggleBackdropMotion() {
    if (prefersReducedMotion.value) return
    setBackdropMotion(isStatic.value ? "animated" : "static")
  }

  let isMounted = false

  onMounted(() => {
    isMounted = true
    if (!isReady.value) {
      const initial = readStoredBackdropMotion()
      motion.value = initial
      applyBackdropMotionDataset(initial)
    }

    reducedMotionQuery ??= window.matchMedia("(prefers-reduced-motion: reduce)")
    prefersReducedMotion.value = reducedMotionQuery.matches
    isReady.value = true

    if (activeConsumers === 0) {
      onStorageEvent = (event: StorageEvent) => {
        if (event.key !== backdropMotionStorageKey) return
        const next = parseBackdropMotion(event.newValue)
        motion.value = next
        applyBackdropMotionDataset(next)
      }
      onReducedMotionChange = (event: MediaQueryListEvent) => {
        prefersReducedMotion.value = event.matches
      }
      window.addEventListener("storage", onStorageEvent)
      reducedMotionQuery.addEventListener("change", onReducedMotionChange)
    }
    activeConsumers += 1
  })

  onBeforeUnmount(() => {
    if (!import.meta.client || !isMounted || activeConsumers === 0) return
    isMounted = false
    activeConsumers -= 1
    if (activeConsumers === 0) {
      if (onStorageEvent) {
        window.removeEventListener("storage", onStorageEvent)
        onStorageEvent = undefined
      }
      if (reducedMotionQuery && onReducedMotionChange) {
        reducedMotionQuery.removeEventListener("change", onReducedMotionChange)
        onReducedMotionChange = undefined
      }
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
