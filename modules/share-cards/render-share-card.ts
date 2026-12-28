import { createHash } from "node:crypto"
import { mkdir, readFile, stat, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { Resvg } from "@resvg/resvg-js"
import { imageSize } from "image-size"
import satori from "satori"
import subsetFont from "subset-font"

export const shareCardWidth = 1200
export const shareCardHeight = 630
const pad = 80
const imgBoxW = 420
const imgBoxH = shareCardHeight - pad * 2
const cacheDir = join(process.cwd(), "node_modules/.cache/ayingott/share-cards")

export interface ShareCardContent {
  byline: string
  title: string
  footnote: string
  footnoteKind: "date" | "text"
  imagePath?: string
}

type SatoriFont = { name: string; weight: 400 | 500; data: Buffer }
type NodeChild = { type: string; props: Record<string, unknown> } | string

const resolveFont = (name: string) =>
  fileURLToPath(import.meta.resolve(`@ayingott/theme/fonts/${name}`))

const fontPaths = {
  bricolage: resolveFont("bricolage-grotesque-latin-opsz-wght-normal.woff2"),
  wenKai400: resolveFont("lxgw-wenkai-400-normal.woff2"),
  wenKai500: resolveFont("lxgw-wenkai-500-normal.woff2"),
  spaceMono: resolveFont("space-mono-latin-400-normal.woff2"),
} as const

const fontCache = new Map<string, Promise<Buffer>>()
let fingerprintPromise: Promise<string> | undefined

const readFont = (path: string) => {
  let pending = fontCache.get(path)
  if (!pending) fontCache.set(path, (pending = readFile(path)))
  return pending
}

const getFingerprint = () =>
  (fingerprintPromise ??= Promise.all(
    Object.values(fontPaths).map((p) =>
      stat(p).then((s) => `${s.size}:${s.mtimeMs}`),
    ),
  ).then((parts) => parts.join("|")))

const subsetCardFont = async (
  path: string,
  text: string,
  variationAxes?: Record<string, number>,
) =>
  subsetFont(await readFont(path), ` ${text}`, {
    targetFormat: "truetype",
    variationAxes,
  })

const h = (
  type: string,
  style: Record<string, unknown>,
  children?: NodeChild | NodeChild[],
  extra?: Record<string, unknown>,
) => ({ type, props: { ...extra, style, children } })

async function readCardImage(imagePath: string) {
  const data = await readFile(imagePath)
  const { width, height, type } = imageSize(data)
  if (!width || !height || (type !== "png" && type !== "jpg")) {
    throw new Error(`分享卡片图片只支持 PNG 与 JPEG：${imagePath}`)
  }
  const scale = Math.min(imgBoxW / width, imgBoxH / height)
  return {
    data,
    source: `data:image/${type === "png" ? "png" : "jpeg"};base64,${data.toString("base64")}`,
    width: Math.round(width * scale),
    height: Math.round(height * scale),
  }
}

async function buildBatchFonts(cards: readonly ShareCardContent[]) {
  const bylines = cards.map((c) => c.byline).join("")
  const footnotes = cards.map((c) => c.footnote).join("")
  const dateFootnotes = cards
    .filter((c) => c.footnoteKind === "date")
    .map((c) => c.footnote)
    .join("")
  const titleSizes = new Map<number, string>()
  for (const c of cards) {
    const size = c.imagePath !== undefined ? 56 : 68
    titleSizes.set(size, `${titleSizes.get(size) ?? ""}${c.title}…`)
  }
  const allTitles = [...titleSizes.values()].join("")

  const [bricolageByline, wenKai500, wenKai400, spaceMono, ...titleFonts] =
    await Promise.all([
      subsetCardFont(fontPaths.bricolage, bylines, { wght: 400, opsz: 30 }),
      subsetCardFont(fontPaths.wenKai500, allTitles + bylines),
      subsetCardFont(fontPaths.wenKai400, footnotes),
      subsetCardFont(fontPaths.spaceMono, dateFootnotes),
      ...[...titleSizes.entries()].map(
        async ([size, text]) =>
          [
            size,
            await subsetCardFont(fontPaths.bricolage, text, {
              wght: 500,
              opsz: Math.min(size, 96),
            }),
          ] as const,
      ),
    ])

  const bySize = new Map(titleFonts)
  return (hasImage: boolean): SatoriFont[] => [
    { name: "Bricolage Grotesque", weight: 400, data: bricolageByline },
    {
      name: "Bricolage Grotesque Title",
      weight: 500,
      data: bySize.get(hasImage ? 56 : 68)!,
    },
    { name: "LXGW WenKai", weight: 500, data: wenKai500 },
    { name: "LXGW WenKai", weight: 400, data: wenKai400 },
    { name: "Space Mono", weight: 400, data: spaceMono },
  ]
}

async function renderOne(
  content: ShareCardContent,
  fonts: SatoriFont[],
  image?: Awaited<ReturnType<typeof readCardImage>>,
) {
  const hasImage = content.imagePath !== undefined
  const textCol = h(
    "div",
    { display: "flex", flexDirection: "column", flex: 1, minWidth: 0 },
    [
      h(
        "div",
        {
          fontFamily: "Bricolage Grotesque, LXGW WenKai",
          fontSize: 30,
          color: "#5a5141",
        },
        content.byline,
      ),
      h(
        "div",
        { display: "flex", flex: 1, alignItems: "center" },
        h(
          "div",
          {
            width: "100%",
            fontFamily: "Bricolage Grotesque Title, LXGW WenKai",
            fontSize: hasImage ? 56 : 68,
            fontWeight: 500,
            lineHeight: 1.25,
            color: "#111111",
            display: "block",
            lineClamp: hasImage ? 4 : 3,
            textOverflow: "ellipsis",
          },
          content.title,
        ),
      ),
      h(
        "div",
        {
          fontFamily:
            content.footnoteKind === "date"
              ? "Space Mono, LXGW WenKai"
              : "LXGW WenKai",
          fontWeight: 400,
          fontSize: 28,
          color: "#5a5141",
        },
        content.footnote,
      ),
    ],
  )

  const children = image
    ? [
        textCol,
        h(
          "div",
          {
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: imgBoxW,
          },
          h("img", { border: "1px solid rgba(17, 17, 17, 0.16)" }, undefined, {
            src: image.source,
            width: image.width,
            height: image.height,
          }),
        ),
      ]
    : [textCol]

  const svg = await satori(
    h(
      "div",
      {
        display: "flex",
        gap: 64,
        width: "100%",
        height: "100%",
        boxSizing: "border-box",
        padding: pad,
        backgroundColor: "#fcf6ea",
      },
      children,
    ),
    { width: shareCardWidth, height: shareCardHeight, fonts },
  )
  return new Resvg(svg, {
    fitTo: { mode: "width", value: shareCardWidth },
    font: { loadSystemFonts: false },
  })
    .render()
    .asPng()
}

export async function renderShareCards(
  cards: readonly ShareCardContent[],
  options: { cache?: boolean } = {},
) {
  if (cards.length === 0) return []
  const useCache = options.cache !== false
  const fingerprint = useCache ? await getFingerprint() : ""
  const results = Array.from<Buffer>({ length: cards.length })
  const missing: {
    index: number
    content: ShareCardContent
    image?: Awaited<ReturnType<typeof readCardImage>>
    keyPath?: string
  }[] = []

  await Promise.all(
    cards.map(async (content, index) => {
      const image = content.imagePath
        ? await readCardImage(content.imagePath)
        : undefined
      let keyPath: string | undefined
      if (useCache) {
        const hash = createHash("sha256")
          .update("v1")
          .update(fingerprint)
          .update(JSON.stringify(content))
        if (image) hash.update(image.data)
        keyPath = join(cacheDir, `${hash.digest("hex")}.png`)
        const cached = await readFile(keyPath).catch(() => undefined)
        if (cached) {
          results[index] = cached
          return
        }
      }
      missing.push({ index, content, image, keyPath })
    }),
  )

  if (missing.length > 0) {
    const fontsFor = await buildBatchFonts(missing.map((m) => m.content))
    if (useCache) await mkdir(cacheDir, { recursive: true })
    await Promise.all(
      missing.map(async ({ index, content, image, keyPath }) => {
        const png = await renderOne(
          content,
          fontsFor(content.imagePath !== undefined),
          image,
        )
        results[index] = png
        if (keyPath) await writeFile(keyPath, png)
      }),
    )
  }
  return results
}

export async function renderShareCard(
  content: ShareCardContent,
  options?: { cache?: boolean },
) {
  return (await renderShareCards([content], options))[0]!
}
