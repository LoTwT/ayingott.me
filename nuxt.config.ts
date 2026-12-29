import tailwindcss from "@tailwindcss/vite"
import { defineNuxtConfig } from "nuxt/config"
import { ownerName } from "./app/utils/profile"

if (process.env.NITRO_PRESET && process.env.NITRO_PRESET !== "static") {
  throw new Error(
    `NITRO_PRESET 只能为 static 或不设置，当前为 ${process.env.NITRO_PRESET}`,
  )
}

export default defineNuxtConfig({
  compatibilityDate: "2026-09-14",
  ssr: true,
  devtools: { enabled: true },
  // nuxt-content-assets must run before @nuxt/content to resolve image attrs cleanly.
  modules: ["nuxt-content-assets", "@nuxt/content", "@nuxtjs/color-mode"],
  css: ["~/assets/main.css"],
  app: {
    viewTransition: true,
    head: {
      htmlAttrs: { lang: "zh-CN" },
      title: ownerName,
      link: [
        {
          rel: "icon",
          type: "image/png",
          sizes: "96x96",
          href: "/favicon.png",
        },
        {
          rel: "icon",
          type: "image/svg+xml",
          sizes: "any",
          href: "/favicon.svg",
        },
        {
          rel: "apple-touch-icon",
          sizes: "180x180",
          href: "/apple-touch-icon.png",
        },
        {
          rel: "alternate",
          type: "application/rss+xml",
          title: `${ownerName} 的文章`,
          href: "/feed.xml",
        },
      ],
      script: [
        {
          key: "theme-preference",
          tagPosition: "bodyOpen",
          innerHTML:
            'document.documentElement.dataset.themePreference = window.__NUXT_COLOR_MODE__?.preference || "system";',
        },
        {
          key: "backdrop-motion",
          tagPosition: "bodyOpen",
          innerHTML:
            'try { document.documentElement.dataset.backdropMotion = localStorage.getItem("ayingott-backdrop-motion") === "static" ? "static" : "animated"; } catch { document.documentElement.dataset.backdropMotion = "animated"; }',
        },
      ],
    },
  },
  runtimeConfig: {
    public: { copyrightYear: new Date().getFullYear() },
  },
  content: {
    experimental: { sqliteConnector: "native" },
    build: {
      markdown: {
        highlight: { theme: { default: "github-light", dark: "github-dark" } },
        remarkPlugins: { "remark-math": {} },
        rehypePlugins: { "rehype-katex": {} },
      },
    },
  },
  contentAssets: { imageSize: "attrs" },
  colorMode: {
    preference: "system",
    fallback: "light",
    classSuffix: "",
    storageKey: "ayingott-color-mode",
  },
  nitro: {
    preset: "static",
    prerender: {
      routes: ["/"],
      autoSubfolderIndex: false,
      failOnError: true,
    },
  },
  features: {
    // Keep post/tag styles in <link> after entry.css so content font subsets override full fonts.
    inlineStyles: (id) =>
      !!id && id.includes(".vue") && !/\/app\/pages\/(?:posts|tags)\//.test(id),
  },
  experimental: {
    viewTransition: true,
    prerenderErrorPages: true,
  },
  hooks: {
    "build:manifest"(manifest) {
      const lazyKeys = [
        "components/posts/PostKatexStylesheet.vue",
        "components/posts/PostTocSheet.vue",
      ]
      for (const key of lazyKeys) {
        const entry = manifest[key]
        if (!entry) {
          throw new Error(
            `构建清单中没有 ${key}，请同步更新 nuxt.config.ts 中的键名`,
          )
        }
        for (const k of [key, ...(entry.css ?? [])]) {
          const res = manifest[k]
          if (res) res.prefetch = false
        }
      }
    },
  },
  vite: { plugins: [tailwindcss()] },
})
