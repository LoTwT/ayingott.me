<script setup lang="ts">
import { computed, onMounted, shallowRef } from "vue"
import { useError, useRoute } from "#imports"
import DoodleFocusRing from "~/components/doodle/DoodleFocusRing.vue"
import DoodleStroke from "~/components/doodle/DoodleStroke.vue"

const route = useRoute()
const error = useError()
const isMounted = shallowRef(false)

const navigationLinks = [
  { label: "首页", href: "/", section: "home" },
  { label: "文章", href: "/posts", section: "posts" },
  { label: "作品", href: "/projects", section: "projects" },
] as const

const currentSection = computed(() => {
  if (error.value) return undefined
  if (route.path === "/") return "home"
  if (/^\/projects\/?$/.test(route.path)) return "projects"
  if (/^\/(?:posts|tags)(?:\/|$)/.test(route.path)) return "posts"
  return undefined
})

onMounted(() => {
  isMounted.value = true
})
</script>

<template>
  <nav class="site-navigation" aria-label="站点导航">
    <ul class="navigation-links flex flex-wrap items-center gap-x-6">
      <li v-for="link in navigationLinks" :key="link.href">
        <NuxtLink
          :to="link.href"
          :aria-current="currentSection === link.section ? 'page' : undefined"
          :class="{ 'is-drawn': isMounted && currentSection === link.section }"
          class="navigation-link doodle-focus-host relative inline-flex min-h-11 items-center text-base whitespace-nowrap text-(--text-muted) hover:text-(--text-secondary) focus-visible:text-(--text-primary) aria-[current=page]:text-(--text-primary)"
        >
          {{ link.label }}
          <DoodleStroke shape="underline" class="navigation-underline" />
          <DoodleFocusRing :pad-x="12" :pad-y="4" />
        </NuxtLink>
      </li>
    </ul>
  </nav>
</template>

<style scoped>
.site-navigation {
  container: site-navigation / inline-size;
}

@container site-navigation (inline-size < 10.5em) {
  .navigation-links {
    column-gap: 0.5rem;
  }
  .navigation-link {
    --focus-oval-pad-x: 6;
    --focus-oval-pad-y: 3;
  }
}

.navigation-underline {
  bottom: 6px;
  left: -4px;
  width: calc(100% + 8px);
  height: 9px;
  stroke-width: 2.2;
  color: var(--doodle-orange);
}

.navigation-link:not([aria-current="page"]):hover .navigation-underline {
  --doodle-offset: 0.55;
}

.navigation-link.is-drawn .navigation-underline {
  --doodle-offset: 0;
}
</style>
