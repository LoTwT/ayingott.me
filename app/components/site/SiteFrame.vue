<script setup lang="ts">
import BackdropMotionToggle from "~/components/backdrop/BackdropMotionToggle.vue"
import CrayonWallpaper from "~/components/backdrop/CrayonWallpaper.vue"
import DoodleBuddy from "~/components/backdrop/DoodleBuddy.vue"
import DoodleFocusRing from "~/components/doodle/DoodleFocusRing.vue"
import SiteFooter from "~/components/site/SiteFooter.vue"
import SiteNavigation from "~/components/site/SiteNavigation.vue"
import ThemeSwitcher from "~/components/theme/ThemeSwitcher.vue"
</script>

<template>
  <div
    class="relative flex min-h-dvh flex-col [--site-footer-height:5rem] [--site-header-height:6rem]"
  >
    <div class="pointer-events-none absolute inset-0 -z-10 print:hidden">
      <CrayonWallpaper />
    </div>
    <div class="pointer-events-none absolute inset-0 z-30 print:hidden">
      <DoodleBuddy />
    </div>
    <a
      href="#main-content"
      class="doodle-focus-host sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-6 focus:z-50 focus:border-[1.5px] focus:border-(--doodle-ink) focus:bg-(--doodle-yellow) focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-(--doodle-ink) focus:shadow-[2px_2px_0_var(--doodle-ink)] sm:focus:left-10"
    >
      跳到正文
      <DoodleFocusRing :pad-x="14" :pad-y="10" />
    </a>
    <!-- Clip rotating theme marks horizontally without clipping vertical overflow. -->
    <header class="site-header relative shrink-0 overflow-x-clip">
      <div class="site-header-navigation min-w-0 ps-6 sm:ps-10">
        <SiteNavigation />
      </div>
      <div class="site-header-controls me-3 flex items-center gap-1 sm:me-7">
        <BackdropMotionToggle />
        <ThemeSwitcher />
      </div>
    </header>
    <div class="mx-auto flex w-full max-w-3xl flex-1 flex-col px-6 sm:px-10">
      <slot />
      <SiteFooter class="mt-auto" />
    </div>
  </div>
</template>

<style scoped>
.site-header {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  column-gap: 0.75rem;
  min-height: var(--site-header-height);
  container-type: inline-size;
}

.site-header-navigation {
  margin-inline-start: max(0px, calc((100cqi - 48rem) / 2));
}

@container (inline-size < 14em) {
  .site-header-controls {
    flex-direction: column;
    gap: 0;
  }
}
</style>
