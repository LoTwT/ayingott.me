<script setup lang="ts">
import "#build/theme-font-content-subsets.css"
import { createError, queryCollection, useAsyncData, useRoute } from "#imports"
import PlacedText from "~/components/doodle/PlacedText.vue"
import PostList from "~/components/posts/PostList.vue"
import { usePageSeo } from "~/composables/usePageSeo"
import { ownerName } from "~/utils/profile"

const tag = String(useRoute().params.tag)

const { data: posts } = await useAsyncData(`tag:${tag}`, async () =>
  (
    await queryCollection("posts")
      .select("path", "title", "date", "tags", "ai")
      .order("date", "DESC")
      .order("path", "ASC")
      .all()
  ).filter((post) => post.tags?.includes(tag)),
)

if (!posts.value?.length) {
  throw createError({
    statusCode: 404,
    statusMessage: "Tag not found",
    fatal: true,
  })
}

usePageSeo({
  title: `#${tag} · ${ownerName}`,
  description: `${ownerName} 写的带有 #${tag} 标签的文章。`,
  path: `/tags/${tag}`,
  imagePath: `/og/tags/${tag}.png`,
})
</script>

<template>
  <main
    id="main-content"
    tabindex="-1"
    class="pt-8 pb-16 focus:outline-none sm:pt-12"
  >
    <h1 class="font-display text-3xl leading-tight font-medium sm:text-4xl">
      <PlacedText :text="`#${tag}`" :delay="0" />
    </h1>
    <PostList :posts="posts ?? []" class="mt-12" />
  </main>
</template>
