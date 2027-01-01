<script setup lang="ts">
import "#build/theme-font-content-subsets.css"
import { Rss } from "@lucide/vue"
import { queryCollection, useAsyncData } from "#imports"
import DoodleFocusRing from "~/components/doodle/DoodleFocusRing.vue"
import PlacedText from "~/components/doodle/PlacedText.vue"
import PostList from "~/components/posts/PostList.vue"
import { usePageSeo } from "~/composables/usePageSeo"
import { ownerName } from "~/utils/profile"

const { data: posts } = await useAsyncData("posts", () =>
  queryCollection("posts")
    .select("path", "title", "date", "tags", "ai")
    .order("date", "DESC")
    .order("path", "ASC")
    .all(),
)

usePageSeo({
  title: `文章 · ${ownerName}`,
  description: `${ownerName} 写的文章。`,
  path: "/posts",
  imagePath: "/og/posts.png",
})
</script>

<template>
  <main
    id="main-content"
    tabindex="-1"
    class="pt-8 pb-16 focus:outline-none sm:pt-12"
  >
    <div class="flex items-center justify-between gap-6">
      <h1 class="font-display text-3xl leading-tight font-medium sm:text-4xl">
        <PlacedText text="文章" :delay="0" />
      </h1>
      <a
        href="/feed.xml"
        aria-label="RSS 订阅"
        title="RSS 订阅"
        class="wobble-on-hover doodle-focus-host relative -mr-3 grid size-11 shrink-0 place-items-center text-(--text-muted) hover:text-(--text-secondary) focus-visible:text-(--text-primary)"
      >
        <Rss
          :size="20"
          :stroke-width="2"
          class="wobble-target"
          aria-hidden="true"
        />
        <DoodleFocusRing :pad-x="0" :pad-y="0" />
      </a>
    </div>
    <PostList v-if="posts?.length" :posts="posts" class="mt-12" />
    <p v-else class="mt-12 text-(--text-muted)">还没有文章</p>
  </main>
</template>
