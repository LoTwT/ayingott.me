<script setup lang="ts">
import HomeIntroduction from "~/components/home/HomeIntroduction.vue"
import { usePageSeo } from "~/composables/usePageSeo"
import {
  contactEmailAddress,
  githubProfileUrl,
  ownerName,
  siteOrigin,
} from "~/utils/profile"

const canonicalUrl = `${siteOrigin}/`

usePageSeo({
  title: ownerName,
  description: `${ownerName} 的个人主页，GitHub、邮箱与简历。`,
  path: "/",
  imagePath: "/og-image.png",
  imageAlt: `米白色背景上的“你好，我是 ${ownerName}”和域名 ${new URL(siteOrigin).host}`,
  jsonLd: {
    key: "person-structured-data",
    data: {
      "@context": "https://schema.org",
      "@type": "Person",
      name: ownerName,
      url: canonicalUrl,
      email: `mailto:${contactEmailAddress}`,
      sameAs: [githubProfileUrl],
    },
  },
})
</script>

<template>
  <main id="main-content" tabindex="-1" class="focus:outline-none">
    <HomeIntroduction />
  </main>
</template>
