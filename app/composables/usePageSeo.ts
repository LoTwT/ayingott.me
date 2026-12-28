import { useHead, useSeoMeta } from "#imports"
import { ownerName, siteOrigin } from "~/utils/profile"

interface PageSeoOptions {
  title: string
  ogTitle?: string
  description: string
  path: string
  imagePath: string
  imageAlt?: string
  ogType?: "website" | "article"
  article?: {
    publishedTime: string
    modifiedTime: string
    tags: string[]
  }
  extraLinks?: readonly {
    rel: "preload"
    as: "font"
    type: string
    href: string
    crossorigin: "anonymous"
  }[]
  jsonLd?: { key: string; data: Record<string, unknown> }
}

export function usePageSeo(options: PageSeoOptions) {
  const canonicalUrl = `${siteOrigin}${options.path}`
  const imageUrl = new URL(options.imagePath, `${siteOrigin}/`).href
  const imageAlt = options.imageAlt ?? options.title
  const ogTitle = options.ogTitle ?? options.title

  useHead({
    link: [
      { rel: "canonical", href: canonicalUrl },
      ...(options.extraLinks ?? []),
    ],
    script: options.jsonLd
      ? [
          {
            key: options.jsonLd.key,
            type: "application/ld+json",
            innerHTML: JSON.stringify(options.jsonLd.data),
          },
        ]
      : undefined,
  })

  useSeoMeta({
    title: options.title,
    description: options.description,
    ogType: options.ogType ?? "website",
    ogSiteName: ownerName,
    ogTitle,
    ogDescription: options.description,
    ogUrl: canonicalUrl,
    ogLocale: "zh_CN",
    ogImage: imageUrl,
    ogImageWidth: 1200,
    ogImageHeight: 630,
    ogImageType: "image/png",
    ogImageAlt: imageAlt,
    twitterCard: "summary_large_image",
    twitterTitle: ogTitle,
    twitterDescription: options.description,
    twitterImage: imageUrl,
    twitterImageAlt: imageAlt,
    ...(options.article
      ? {
          articlePublishedTime: options.article.publishedTime,
          articleModifiedTime: options.article.modifiedTime,
          articleAuthor: [`${siteOrigin}/`],
          articleTag: options.article.tags,
        }
      : {}),
  })
}
