<script setup lang="ts">
import "#build/theme-font-content-subsets.css"
import "~/assets/article-content.css"
import paperMonoFontUrl from "@ayingott/theme/fonts/paper-mono-latin-wght-normal.woff2?url"
import { defineAsyncComponent, shallowRef, useTemplateRef } from "vue"
import { createError, queryCollection, useAsyncData, useRoute } from "#imports"
import PostAiBadge from "~/components/posts/PostAiBadge.vue"
import PostBackToTop from "~/components/posts/PostBackToTop.vue"
import PostTagLinks from "~/components/posts/PostTagLinks.vue"
import PostToc from "~/components/posts/PostToc.vue"
import SiteBackLink from "~/components/site/SiteBackLink.vue"
import { usePageSeo } from "~/composables/usePageSeo"
import { ownerName, siteOrigin } from "~/utils/profile"

const PostKatexStylesheet = defineAsyncComponent(
  () => import("~/components/posts/PostKatexStylesheet.vue"),
)
const slug = String(useRoute().params.slug)
const postTitle = useTemplateRef<HTMLHeadingElement>("postTitle")
const isBackToTopVisible = shallowRef(false)

const { data: post } = await useAsyncData(`post:${slug}`, () =>
  queryCollection("posts").path(`/posts/${slug}`).first(),
)

if (!post.value) {
  throw createError({
    statusCode: 404,
    statusMessage: "Post not found",
    fatal: true,
  })
}

const article = post.value
const articleTags = article.tags ?? []
const tocLinks = article.body.toc?.links ?? []
const containsMath = JSON.stringify(article.body).includes('"katex"')
const canonicalUrl = `${siteOrigin}${article.path}`
const imagePath = `/og/posts/${slug}.png`
const dateModified = article.updated ?? article.date

usePageSeo({
  title: `${article.title} · ${ownerName}`,
  ogTitle: article.title,
  description: article.description,
  path: article.path,
  imagePath,
  ogType: "article",
  article: {
    publishedTime: article.date,
    modifiedTime: dateModified,
    tags: articleTags,
  },
  extraLinks: import.meta.server
    ? ([
        {
          rel: "preload",
          as: "font",
          type: "font/woff2",
          href: paperMonoFontUrl,
          crossorigin: "anonymous",
        },
      ] as const)
    : undefined,
  jsonLd: {
    key: "blog-posting-structured-data",
    data: {
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: article.title,
      description: article.description,
      datePublished: article.date,
      dateModified,
      inLanguage: "zh-CN",
      url: canonicalUrl,
      mainEntityOfPage: canonicalUrl,
      image: `${siteOrigin}${imagePath}`,
      keywords: articleTags,
      author: { "@type": "Person", name: ownerName, url: `${siteOrigin}/` },
    },
  },
})
</script>

<template>
  <main
    id="main-content"
    tabindex="-1"
    class="flex flex-1 flex-col pt-8 focus:outline-none sm:pt-12"
  >
    <article class="relative">
      <header class="post-header">
        <p class="font-mono text-sm text-(--text-muted) tabular-nums">
          <time :datetime="article.date">{{ article.date }}</time>
          <template v-if="article.updated">
            · 更新于
            <time :datetime="article.updated">{{ article.updated }}</time>
          </template>
        </p>
        <h1
          ref="postTitle"
          class="mt-2 font-display text-3xl leading-tight font-medium text-balance sm:text-4xl"
        >
          {{ article.title }}
        </h1>
        <div
          v-if="article.ai || articleTags.length > 0"
          class="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2"
        >
          <PostAiBadge v-if="article.ai" />
          <PostTagLinks :tags="articleTags" size="regular" />
        </div>
      </header>
      <ContentRenderer
        :value="article"
        class="article-content post-body mt-10"
      />
      <PostToc :links="tocLinks" :back-to-top-visible="isBackToTopVisible" />
    </article>
    <div class="mt-auto pt-16">
      <SiteBackLink to="/posts">全部文章</SiteBackLink>
    </div>
    <PostKatexStylesheet v-if="containsMath" />
    <PostBackToTop
      :observed-title="postTitle"
      @visibility-change="isBackToTopVisible = $event"
    />
  </main>
</template>

<style scoped>
@media (prefers-reduced-motion: no-preference) {
  .post-header {
    --placed-rotation: -0.8deg;
    animation: dropped 520ms var(--ease-sticker) both;
  }
  .post-body {
    animation: faded-in 400ms 240ms both;
  }
}
</style>
