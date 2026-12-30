import { lstat, mkdir, readdir, readFile, writeFile } from "node:fs/promises"
import { dirname, extname, join, relative, resolve, sep } from "node:path"
import type { Nodes } from "mdast"
import { imageSize } from "image-size"
import { fromMarkdown } from "mdast-util-from-markdown"
import { defineNuxtModule } from "nuxt/kit"
import { parseDocument } from "yaml"
import { z } from "zod"
import { ownerName, projectsPage, siteOrigin } from "../app/utils/profile"
import type { ShareCardContent } from "./share-cards/render-share-card"
import { renderShareCards } from "./share-cards/render-share-card"

export const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const contentExts = new Set([".md", ".yml", ".yaml", ".json"])
const shareCardExts = new Set([".png", ".jpg", ".jpeg"])
const frontmatterRe = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/
const undefImgRefRe = /(?:^|[^\\])(?:\\\\)*!\[([^\]]*)\]\[([^\]]*)\]/g

export function isExistingCalendarDate(value: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!m) return false
  const [y, mo, d] = m.slice(1).map(Number) as [number, number, number]
  if (mo < 1 || mo > 12) return false
  const end = new Date(0)
  end.setUTCFullYear(y, mo, 0)
  return d >= 1 && d <= end.getUTCDate()
}

const reqStr = () =>
  z.string({
    error: (i) => (i.input === undefined ? "缺少必填字段" : "必须是字符串"),
  })

const dateSchema = reqStr().refine(
  isExistingCalendarDate,
  "必须是真实存在的 YYYY-MM-DD 日期",
)

const postSchema = z
  .strictObject(
    {
      title: reqStr().trim().min(1, "不能为空"),
      description: reqStr().trim().min(1, "不能为空"),
      date: dateSchema,
      updated: dateSchema.optional(),
      image: z.string("必须是文章目录内图片的相对路径").optional(),
      tags: z
        .array(
          z.string().regex(slugPattern, "标签必须匹配 slug 格式，如 nuxt、css"),
          "必须是字符串数组",
        )
        .optional(),
      ai: z.boolean("必须是布尔值").optional(),
    },
    {
      error: (i) =>
        i.code === "unrecognized_keys"
          ? `不支持的字段：${i.keys.join("、")}`
          : undefined,
    },
  )
  .refine((fm) => !fm.updated || fm.updated >= fm.date, {
    message: "updated 不能早于 date",
    path: ["updated"],
  })

export type PostFrontmatter = z.infer<typeof postSchema>

export function inspectMarkdownBody(tree: Nodes, rawMarkdown: string) {
  const defs = new Map<string, string>()
  const imageUrls: string[] = []
  const refIds: string[] = []
  const undefinedImageReferences: string[] = []
  let hasTopLevelHeading = false
  const stack: Nodes[] = [tree]
  while (stack.length > 0) {
    const node = stack.pop()!
    if (node.type === "image") imageUrls.push(node.url)
    else if (node.type === "imageReference") refIds.push(node.identifier)
    else if (node.type === "definition") defs.set(node.identifier, node.url)
    else if (node.type === "heading" && node.depth === 1)
      hasTopLevelHeading = true
    else if (node.type === "text") {
      const s = node.position?.start.offset
      const e = node.position?.end.offset
      const raw =
        s !== undefined && e !== undefined
          ? rawMarkdown.slice(s, e)
          : node.value
      for (const m of raw.matchAll(undefImgRefRe)) {
        undefinedImageReferences.push(m[2] || m[1]!)
      }
    }
    if ("children" in node) stack.push(...(node.children as Nodes[]))
  }
  for (const id of refIds) imageUrls.push(defs.get(id)!)
  return { imageUrls, undefinedImageReferences, hasTopLevelHeading }
}

const isRelUrl = (url: string) => !/^(?:[a-z][a-z\d+.-]*:|\/|#)/i.test(url)

async function resolvePostImage(postDir: string, url: string) {
  if (!url.trim()) return { error: "图片地址为空" }
  if (!isRelUrl(url)) return {}
  let decoded: string
  try {
    decoded = decodeURI(url.replace(/[?#].*$/, ""))
  } catch {
    return { error: `图片路径无法解码：${url}` }
  }
  const imagePath = resolve(postDir, decoded)
  if (!imagePath.startsWith(postDir + sep))
    return { error: `图片路径越出文章目录：${url}` }
  const kind = await lstat(imagePath).then(
    (s) => (s.isSymbolicLink() ? "symlink" : s.isFile() ? "file" : "other"),
    () => "missing" as const,
  )
  if (kind === "symlink") return { symlink: true as const }
  return kind === "file" ? { imagePath } : { error: `图片不存在：${url}` }
}

async function checkShareCardImage(postDir: string, url: string) {
  if (!url.trim()) return "图片地址为空"
  if (!isRelUrl(url)) return "必须是文章目录内图片的相对路径"
  if (!shareCardExts.has(extname(url).toLowerCase()))
    return "分享卡片图片只支持 PNG 与 JPEG"
  const res = await resolvePostImage(postDir, url)
  if (res.error) return res.error
  if (res.symlink || !res.imagePath) return undefined
  const type = await readFile(res.imagePath).then(
    (d) => {
      try {
        return imageSize(d).type
      } catch {
        return undefined
      }
    },
    () => undefined,
  )
  return type === "png" || type === "jpg"
    ? undefined
    : `不是有效的 PNG 或 JPEG 图片：${url}`
}

async function validatePost(contentDir: string, slug: string) {
  const postDir = join(contentDir, "posts", slug)
  const postFile = join(postDir, "index.md")
  const display = relative(process.cwd(), postFile)
  const source = await readFile(postFile, "utf8")
  const fmMatch = frontmatterRe.exec(source)
  if (!fmMatch) return { errors: [`${display}：缺少以 --- 包围的 frontmatter`] }

  const doc = parseDocument(fmMatch[1]!)
  if (doc.errors.length > 0) {
    return {
      errors: doc.errors.map(
        (e) => `${display}：frontmatter 无法解析：${e.message}`,
      ),
    }
  }

  const errors: string[] = []
  const parsed = postSchema.safeParse(doc.toJSON() ?? {})
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      errors.push(
        `${display}：${issue.path.join(".") || "frontmatter"}：${issue.message}`,
      )
    }
  }

  const rawBody = source.slice(fmMatch[0].length)
  const body = inspectMarkdownBody(fromMarkdown(rawBody), rawBody)
  if (body.hasTopLevelHeading) {
    errors.push(
      `${display}：正文不要使用一级标题，文章标题由 frontmatter 的 title 提供`,
    )
  }
  for (const label of body.undefinedImageReferences) {
    errors.push(`${display}：未定义的图片引用：${label}`)
  }

  const imgErrors = await Promise.all([
    ...body.imageUrls.map((u) =>
      resolvePostImage(postDir, u).then((r) =>
        r.error ? `${display}：${r.error}` : undefined,
      ),
    ),
    ...(parsed.data?.image !== undefined
      ? [
          checkShareCardImage(postDir, parsed.data.image).then((e) =>
            e ? `${display}：image：${e}` : undefined,
          ),
        ]
      : []),
  ])
  for (const e of imgErrors) if (e) errors.push(e)
  return { errors, frontmatter: parsed.data }
}

export async function validateContentPosts(contentDirectory: string) {
  const rootDir = resolve(contentDirectory)
  const errors: string[] = []
  const slugs = new Set<string>()
  const entries = await readdir(rootDir, {
    recursive: true,
    withFileTypes: true,
  }).catch((err: NodeJS.ErrnoException) => {
    if (err.code === "ENOENT") return []
    throw err
  })

  for (const entry of entries) {
    const entryPath = join(entry.parentPath, entry.name)
    const segs = relative(rootDir, entryPath).split(sep)
    const display = relative(process.cwd(), entryPath)
    if (entry.isSymbolicLink()) {
      errors.push(`${display}：content/ 中不能使用符号链接`)
      continue
    }
    if (segs.some((s) => s.startsWith("."))) {
      if (
        segs[0] === "posts" &&
        segs.length === 2 &&
        segs[1]!.startsWith(".") &&
        entry.isDirectory()
      ) {
        errors.push(`${display}：content/posts/ 下不能有隐藏目录`)
      }
      continue
    }
    if (!entry.isFile()) continue
    if (segs[0] === "posts" && segs.length >= 3) {
      const slug = segs[1]!
      if (slug === "index") {
        errors.push(`${display}：文章目录不能命名为 index`)
        continue
      }
      if (!slugPattern.test(slug)) {
        errors.push(`${display}：文章目录名 ${slug} 必须匹配 ${slugPattern}`)
        continue
      }
      if (segs.length === 3 && segs[2] === "index.md") {
        slugs.add(slug)
        continue
      }
    }
    if (contentExts.has(extname(entry.name).toLowerCase())) {
      errors.push(
        `${display}：只允许 content/posts/<slug>/index.md 作为内容文件`,
      )
    }
  }

  const results = await Promise.all(
    [...slugs]
      .toSorted()
      .map(async (slug) => ({ slug, ...(await validatePost(rootDir, slug)) })),
  )
  const posts: { slug: string; frontmatter: PostFrontmatter }[] = []
  for (const r of results) {
    errors.push(...r.errors)
    if (r.frontmatter) posts.push({ slug: r.slug, frontmatter: r.frontmatter })
  }
  return { errors, posts }
}

const describeCount = (n: number) => (n > 0 ? `共 ${n} 篇文章` : "还没有文章")

export function collectPrerenderRoutes(
  posts: readonly { slug: string; frontmatter: { tags?: readonly string[] } }[],
) {
  const tags = [
    ...new Set(posts.flatMap((p) => p.frontmatter.tags ?? [])),
  ].toSorted()
  return [
    "/posts",
    projectsPage.path,
    ...posts.map((p) => `/posts/${p.slug}`),
    ...tags.map((t) => `/tags/${t}`),
    "/feed.xml",
    "/sitemap.xml",
  ]
}

export default defineNuxtModule({
  meta: { name: "content-posts" },
  async setup(_options, nuxt) {
    const contentDir = join(nuxt.options.rootDir, "content")
    const { errors, posts } = await validateContentPosts(contentDir)
    if (errors.length > 0) {
      throw new Error(
        `文章内容校验失败（${errors.length} 项）：\n${errors.map((e) => `  - ${e}`).join("\n")}`,
      )
    }

    const tags = [
      ...new Set(posts.flatMap((p) => p.frontmatter.tags ?? [])),
    ].toSorted()
    if (!nuxt.options.dev && !Reflect.get(nuxt.options, "_prepare")) {
      nuxt.hook("nitro:build:public-assets", async (nitro) => {
        const siteHost = new URL(siteOrigin).host
        const pub = nitro.options.output.publicDir
        const jobs: { out: string; content: ShareCardContent }[] = [
          ...posts.map((p) => ({
            out: join(pub, "og/posts", `${p.slug}.png`),
            content: {
              kind: "article" as const,
              ownerName,
              siteHost,
              title: p.frontmatter.title,
              date: p.frontmatter.date,
              tags: p.frontmatter.tags,
              ai: p.frontmatter.ai,
              imagePath: p.frontmatter.image
                ? resolve(
                    contentDir,
                    "posts",
                    p.slug,
                    decodeURI(p.frontmatter.image),
                  )
                : undefined,
            },
          })),
          {
            out: join(pub, "og/posts.png"),
            content: {
              kind: "cover",
              ownerName,
              siteHost,
              title: "文章",
              subtitle: describeCount(posts.length),
            },
          },
          {
            out: join(pub, projectsPage.shareImagePath),
            content: {
              kind: "cover",
              ownerName,
              siteHost,
              title: projectsPage.title,
              subtitle: projectsPage.description,
            },
          },
          ...tags.map((tag) => ({
            out: join(pub, "og/tags", `${tag}.png`),
            content: {
              kind: "cover" as const,
              ownerName,
              siteHost,
              title: `#${tag}`,
              subtitle: describeCount(
                posts.filter((p) => p.frontmatter.tags?.includes(tag)).length,
              ),
            },
          })),
        ]
        const pngs = await renderShareCards(jobs.map((j) => j.content))
        await Promise.all(
          jobs.map(async (j, i) => {
            await mkdir(dirname(j.out), { recursive: true })
            await writeFile(j.out, pngs[i]!)
          }),
        )
      })
    }

    nuxt.options.nitro.prerender ??= {}
    nuxt.options.nitro.prerender.routes = [
      ...(nuxt.options.nitro.prerender.routes ?? []),
      ...collectPrerenderRoutes(posts),
    ]
  },
})
