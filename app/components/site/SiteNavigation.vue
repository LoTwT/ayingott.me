<script setup lang="ts">
import { computed, onMounted, shallowRef } from "vue"
import { useError, useRoute } from "#imports"
import DoodleFocusRing from "~/components/doodle/DoodleFocusRing.vue"
import DoodleStroke from "~/components/doodle/DoodleStroke.vue"

const route = useRoute()
const error = useError()

const navigationLinks = [
  { label: "首页", href: "/", section: "home" },
  { label: "文章", href: "/posts", section: "posts" },
  { label: "作品", href: "/projects", section: "projects" },
] as const

// Post and tag pages belong to the posts section; error pages have no current section.
const currentSection = computed(() => {
  if (error.value) return undefined
  if (route.path === "/") return "home"
  if (/^\/projects\/?$/.test(route.path)) return "projects"
  if (/^\/(?:posts|tags)(?:\/|$)/.test(route.path)) return "posts"
  return undefined
})

// The stroke is drawn after mounting so that it animates on the first load too; it then
// continues from wherever a hover preview left it instead of restarting from nothing.
const isMounted = shallowRef(false)
onMounted(() => {
  isMounted.value = true
})
</script>

<template>
  <nav class="site-navigation" aria-label="站点导航">
    <ul class="navigation-links">
      <li v-for="link in navigationLinks" :key="link.href">
        <NuxtLink
          :to="link.href"
          :aria-current="currentSection === link.section ? 'page' : undefined"
          :class="{ 'is-drawn': isMounted && currentSection === link.section }"
          class="navigation-link doodle-focus-host relative inline-flex min-h-11 items-center text-base text-(--text-muted) hover:text-(--text-secondary) focus-visible:text-(--text-primary) aria-[current=page]:text-(--text-primary)"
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

.navigation-links {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  column-gap: 1.5rem;
}

.navigation-link {
  white-space: nowrap;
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

/* Hovering another section previews about half of its stroke. */
.navigation-link:not([aria-current="page"]):hover .navigation-underline {
  --doodle-offset: 0.55;
}

/* The current section finishes its stroke; the previous one is wiped back out. */
.navigation-link.is-drawn .navigation-underline {
  --doodle-offset: 0;
}
</style>
