<script setup lang="ts">
import { ArrowUpRight } from "@lucide/vue"
import DoodleFocusRing from "~/components/doodle/DoodleFocusRing.vue"
import DoodleStroke from "~/components/doodle/DoodleStroke.vue"
import PlacedText from "~/components/doodle/PlacedText.vue"
import ProjectList from "~/components/projects/ProjectList.vue"
import { usePageSeo } from "~/composables/usePageSeo"
import { projects } from "~/data/projects"
import {
  contentLinkColor,
  githubProfileUrl,
  ownerName,
  projectsPage,
} from "~/utils/profile"

usePageSeo({
  title: `${projectsPage.title} · ${ownerName}`,
  description: projectsPage.description,
  path: projectsPage.path,
  imagePath: projectsPage.shareImagePath,
})
</script>

<template>
  <main
    id="main-content"
    tabindex="-1"
    class="pt-8 pb-16 focus:outline-none sm:pt-12"
  >
    <h1 class="font-display text-3xl leading-tight font-medium sm:text-4xl">
      <PlacedText :text="projectsPage.title" :delay="0" />
    </h1>
    <p class="mt-3 text-base leading-7 text-(--text-muted)">
      {{ projectsPage.description }}
    </p>
    <ProjectList :projects="projects" class="mt-12" />
    <p
      class="mt-16 flex flex-wrap items-center gap-2 text-sm text-(--text-muted)"
    >
      更多项目，在
      <a
        :href="githubProfileUrl"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Lo 的 GitHub（新标签页打开）"
        class="doodle-focus-host relative inline-flex min-h-11 items-center gap-1 text-(--text-muted) hover:text-(--text-primary) focus-visible:text-(--text-primary)"
        :style="{ '--content-link-color': contentLinkColor('profile:github') }"
      >
        GitHub <ArrowUpRight :size="16" aria-hidden="true" />
        <DoodleStroke shape="wave" class="doodle-wave bottom-[0.4375rem]" />
        <DoodleFocusRing :pad-x="11" :pad-y="0" />
      </a>
    </p>
  </main>
</template>
