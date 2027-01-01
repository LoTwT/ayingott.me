import { createHash, randomBytes } from "node:crypto"
import { mkdir, readFile, rename, stat, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { Resvg } from "@resvg/resvg-js"
import { imageSize } from "image-size"
import satori from "satori"
import subsetFont from "subset-font"
import type { BackdropShape } from "../../app/components/backdrop/wallpaper-tile.ts"
import { backdropShapes } from "../../app/components/backdrop/wallpaper-tile.ts"

export const shareCardWidth = 1200
export const shareCardHeight = 630

const padTop = 68
const padX = 80
const padBottom = 84
const fullTitleWidth = shareCardWidth - padX * 2 - 20
const imageColumnWidth = 420
const imageColumnGap = 56
const imageTitleWidth =
  shareCardWidth - padX * 2 - imageColumnWidth - imageColumnGap
const imageMaxWidth = 416
const imageMaxHeight = 388
const cacheDir = join(process.cwd(), "node_modules/.cache/ayingott/share-cards")

export type ShareCardContent =
  | {
      kind: "article"
      ownerName: string
      siteHost: string
      title: string
      date: string
      tags?: readonly string[]
      ai?: boolean
      imagePath?: string
    }
  | {
      kind: "cover"
      ownerName: string
      siteHost: string
      title: string
      subtitle: string
    }

type SatoriFont = {
  name: string
  weight: 400 | 500 | 600 | 700
  data: Buffer
}

type NodeChild = { type: string; props: Record<string, unknown> } | string

interface TitleBounds {
  right: number
  top: number
  bottom: number
}

// Light-theme palette mirrored from app/assets/site-palette.css.
const palette = {
  canvas: "#fcf6ea",
  paper: "#fefbf5",
  ink: "#111111",
  muted: "#5a5141",
  yellow: "#ffd02f",
  orange: "#ff6b4a",
  pink: "#ff7ab8",
  purple: "#c3a6ff",
  blue: "#3d5afe",
  green: "#3ddc84",
} as const

// Hand-drawn stroke paths matching app/components/doodle/DoodleStroke.vue.
const doodleStroke = {
  marker: "M2 12 C 25 9, 60 14, 98 10",
  sparkle: "M5 12 L2 5 M11 9 L12.5 1.5 M15 14 L21 11.5",
} as const

const resolveFont = (name: string) =>
  fileURLToPath(import.meta.resolve(`@ayingott/theme/fonts/${name}`))

const fontPaths = {
  sourceSans3: resolveFont("source-sans-3-latin-wght-normal.woff2"),
  wenKai400: resolveFont("lxgw-wenkai-400-normal.woff2"),
  wenKai500: resolveFont("lxgw-wenkai-500-normal.woff2"),
  paperMono: resolveFont("paper-mono-latin-wght-normal.woff2"),
} as const

const selfPath = fileURLToPath(import.meta.url)
const wallpaperModulePath = fileURLToPath(
  new URL("../../app/components/backdrop/wallpaper-tile.ts", import.meta.url),
)

const fontCache = new Map<string, Promise<Buffer>>()
let fingerprintPromise: Promise<string> | undefined

const readFont = (path: string) => {
  let pending = fontCache.get(path)
  if (!pending) fontCache.set(path, (pending = readFile(path)))
  return pending
}

// Hash both font metadata and template source so visual edits invalidate cache automatically.
const getFingerprint = () =>
  (fingerprintPromise ??= Promise.all([
    ...Object.values(fontPaths).map((p) =>
      stat(p).then((s) => `${s.size}:${s.mtimeMs}`),
    ),
    readFile(selfPath),
    readFile(wallpaperModulePath),
  ]).then((parts) => {
    const hash = createHash("sha256")
    for (const part of parts) hash.update(part)
    return hash.digest("hex")
  }))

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

const svgNode = (
  viewBox: string,
  width: number,
  height: number,
  children: NodeChild | NodeChild[],
  style: Record<string, unknown> = {},
  extra: Record<string, unknown> = {},
) => ({
  type: "svg",
  props: {
    xmlns: "http://www.w3.org/2000/svg",
    viewBox,
    width,
    height,
    style,
    ...extra,
    children,
  },
})

const pathNode = (d: string, props: Record<string, unknown> = {}) => ({
  type: "path",
  props: { d, ...props },
})

const circleNode = (props: Record<string, unknown>) => ({
  type: "circle",
  props,
})

const ellipseNode = (props: Record<string, unknown>) => ({
  type: "ellipse",
  props,
})

const gNode = (
  props: Record<string, unknown>,
  children: NodeChild | NodeChild[],
) => ({ type: "g", props: { ...props, children } })

const wordSegmenter = new Intl.Segmenter("zh-CN", { granularity: "word" })
const graphemeSegmenter = new Intl.Segmenter("zh-CN", {
  granularity: "grapheme",
})
const noStartChars = new Set("，。、：；！？）”’」』》】.,:;!?)]")
const noEndChars = new Set("（“‘「『《【([")
const strongBreakChars = new Set("：；，。、！？）”」』》】")
const softBreakChars = new Set(" 的与和为在到")
const trailingPunctRe = /[，。、：；！？（“‘「『《【.,:;!?([\s]+$/u
const emojiRe = /\p{Extended_Pictographic}/u

function graphemeWeight(grapheme: string) {
  if (grapheme === " ") return 0.34
  if (grapheme === "—" || grapheme === "…") return 0.95
  if (emojiRe.test(grapheme)) return 1.05
  if (/[“”‘’「」『』（）《》【】]/.test(grapheme)) return 0.72
  if (/[，。、：；！？]/.test(grapheme)) return 0.85
  if (/[\u3000-\u9fff\uff00-\uffef]/.test(grapheme)) return 1.0
  if (/^[MWmw@%]$/.test(grapheme)) return 0.88
  if (/^[A-Z]$/.test(grapheme)) return 0.72
  return 0.56
}

export function visualWidthUnits(text: string) {
  let sum = 0
  for (const { segment } of graphemeSegmenter.segment(text)) {
    sum += graphemeWeight(segment)
  }
  return sum
}

function splitGraphemes(text: string) {
  return [...graphemeSegmenter.segment(text)].map((s) => s.segment)
}

function truncateToMaxUnits(text: string, maxUnits: number) {
  const ellipsisW = graphemeWeight("…")
  const cleaned = text.trimEnd().replace(trailingPunctRe, "")
  const graphemes = splitGraphemes(cleaned)
  let out = ""
  let used = 0
  for (const g of graphemes) {
    const gw = graphemeWeight(g)
    if (used + gw + ellipsisW > maxUnits) break
    out += g
    used += gw
  }
  out = out.replace(trailingPunctRe, "")
  return out ? `${out}…` : "…"
}

function splitOverwideToken(token: string, maxUnits: number): string[] {
  if (visualWidthUnits(token) <= maxUnits) return [token]
  // First split along natural path/URL/identifier delimiters (keeping delimiter attached to preceding piece).
  const subParts = token.match(/[^/_.-]+[/_.-]*|[/_.-]+/g) ?? [token]
  const out: string[] = []
  for (const part of subParts) {
    if (visualWidthUnits(part) <= maxUnits) {
      out.push(part)
      continue
    }
    // Hard-split any remaining atomic chunk by grapheme cluster.
    let chunk = ""
    let chunkW = 0
    for (const g of splitGraphemes(part)) {
      const gw = graphemeWeight(g)
      if (chunk && chunkW + gw > maxUnits) {
        out.push(chunk)
        chunk = g
        chunkW = gw
      } else {
        chunk += g
        chunkW += gw
      }
    }
    if (chunk) out.push(chunk)
  }
  return out
}

function tokenizeTitle(text: string, maxUnits: number) {
  const raw = [...wordSegmenter.segment(text)].map((s) => s.segment)
  const merged: string[] = []
  for (const seg of raw) {
    const prev = merged[merged.length - 1]
    // Keep short compound identifiers (including protocol prefixes like https://) together when they fit.
    const isAsciiCompound =
      prev !== undefined &&
      /^[A-Za-z0-9#._/:-]+$/.test(prev) &&
      /^[A-Za-z0-9._/:-]+$/.test(seg)
    if (isAsciiCompound && visualWidthUnits(prev + seg) <= maxUnits * 0.72) {
      merged[merged.length - 1] = prev + seg
    } else if (prev === "https:" && seg === "//") {
      merged[merged.length - 1] = prev + seg
    } else if (prev === "http:" && seg === "//") {
      merged[merged.length - 1] = prev + seg
    } else {
      merged.push(seg)
    }
  }
  return merged.flatMap((tok) => splitOverwideToken(tok, maxUnits))
}

function trimLineTokens(tokens: readonly string[]) {
  return tokens.join("").trim()
}

export function balanceTitleLines(
  title: string,
  maxWidthPx: number,
  fontSize: number,
  maxLines: number,
): string[] {
  const maxUnits = (maxWidthPx * 0.96) / fontSize
  const total = visualWidthUnits(title)
  if (total <= maxUnits) return [title]
  if (maxLines <= 1) return [truncateToMaxUnits(title, maxUnits)]

  const tokens = tokenizeTitle(title, maxUnits)
  const n = tokens.length
  const prefix = new Float64Array(n + 1)
  for (let i = 0; i < n; i++) {
    prefix[i + 1] = prefix[i]! + visualWidthUnits(tokens[i]!)
  }

  const spanUnits = (i: number, j: number) => {
    let s = i
    let e = j
    while (s < e && tokens[s]!.trim() === "") s++
    while (e > s && tokens[e - 1]!.trim() === "") e--
    return prefix[e]! - prefix[s]!
  }

  const canBreakAt = (j: number) => {
    if (j <= 0 || j >= n) return true
    const prev = tokens[j - 1]!
    const next = tokens[j]!
    if (noEndChars.has(prev[prev.length - 1]!)) return false
    if (noStartChars.has(next[0]!)) return false
    return true
  }

  for (let k = 2; k <= maxLines; k++) {
    const ideal = total / k
    const dp = Array.from({ length: k + 1 }, () =>
      new Float64Array(n + 1).fill(Infinity),
    )
    const prevIdx = Array.from({ length: k + 1 }, () =>
      new Int32Array(n + 1).fill(-1),
    )
    dp[0]![0] = 0

    for (let line = 1; line <= k; line++) {
      for (let end = 1; end <= n; end++) {
        if (line < k && !canBreakAt(end)) continue
        if (line === k && end !== n) continue
        for (let start = 0; start < end; start++) {
          const prevCost = dp[line - 1]![start]!
          if (!Number.isFinite(prevCost)) continue
          const w = spanUnits(start, end)
          if (w <= 0 || w > maxUnits) continue

          let cost = (w - ideal) ** 2
          if (w < 3.5) cost += 28
          if (line < k) {
            const lastTok = tokens[end - 1]!
            const lastChar = lastTok[lastTok.length - 1]!
            if (strongBreakChars.has(lastChar)) cost -= 6.5
            else if (softBreakChars.has(lastChar)) cost -= 3.5
            if (lastTok.trim() === "") cost -= 2.5
          }
          if (line === 1 && w < ideal * 0.78) cost += 4

          const candidate = prevCost + cost
          if (candidate < dp[line]![end]!) {
            dp[line]![end] = candidate
            prevIdx[line]![end] = start
          }
        }
      }
    }

    if (Number.isFinite(dp[k]![n]!)) {
      const result: string[] = []
      let cur = n
      for (let line = k; line >= 1; line--) {
        const start = prevIdx[line]![cur]!
        result.unshift(tokens.slice(start, cur).join("").trim())
        cur = start
      }
      return result
    }
  }

  // Fallback for ultra-long titles exceeding maxLines: honor kinsoku and truncate cleanly with ellipsis.
  const finalLines: string[] = []
  let lineToks: string[] = []
  let curW = 0

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i]!
    const tw = visualWidthUnits(tok)
    if (lineToks.length === 0 && tok.trim() === "") continue

    if (lineToks.length > 0 && curW + tw > maxUnits) {
      if (finalLines.length === maxLines - 1) {
        finalLines.push(truncateToMaxUnits(trimLineTokens(lineToks), maxUnits))
        lineToks = []
        break
      }

      // Move trailing no-end punctuation (or preceding token when next starts with no-start punct) to next line.
      const carry: string[] = []
      if (noStartChars.has(tok[0]!) && lineToks.length > 1) {
        const prev = lineToks.pop()!
        carry.unshift(prev)
      }
      while (lineToks.length > 1) {
        const last = lineToks[lineToks.length - 1]!
        if (!noEndChars.has(last[last.length - 1]!)) break
        carry.unshift(lineToks.pop()!)
      }

      finalLines.push(trimLineTokens(lineToks))
      lineToks = carry.filter((t, idx) => idx > 0 || t.trim() !== "")
      curW = visualWidthUnits(lineToks.join(""))

      // Re-process current token on the new line.
      i--
      continue
    }

    lineToks.push(tok)
    curW += tw
  }

  if (lineToks.length > 0 && finalLines.length < maxLines) {
    const tail = trimLineTokens(lineToks)
    finalLines.push(
      visualWidthUnits(tail) > maxUnits
        ? truncateToMaxUnits(tail, maxUnits)
        : tail,
    )
  }

  return finalLines.length > 0
    ? finalLines
    : [truncateToMaxUnits(title, maxUnits)]
}

export function chooseArticleFontSize(title: string, hasImage: boolean) {
  const units = visualWidthUnits(title)
  if (hasImage) {
    if (units <= 14) return 54
    if (units <= 22) return 48
    return 44
  }
  // 1020 * 0.96 / 68 ≈ 14.4 units fit cleanly on one 68px line.
  if (units <= 14.4) return 68
  if (units <= 24) return 60
  if (units <= 36) return 54
  return 48
}

export function coverTitleSize(title: string) {
  const units = visualWidthUnits(title)
  if (units <= 3) return 112
  if (units <= 7) return 94
  if (units <= 12) return 78
  return 66
}

export function fitVisibleTags(
  tags: readonly string[],
  budgetPx: number,
  fontSize = 22,
  gap = 20,
) {
  if (tags.length === 0 || budgetPx <= 0) {
    return { shown: [] as string[], extra: 0 }
  }

  const monoCharPx = fontSize * 0.62
  const maxCount = Math.min(3, tags.length)
  const shown: string[] = []
  let used = 0

  for (let i = 0; i < maxCount; i++) {
    const tag = tags[i]!
    const tagW = (tag.length + 1) * monoCharPx
    const remainingAfter = tags.length - (i + 1)
    const plusReserve =
      remainingAfter > 0
        ? gap + `+${remainingAfter}`.length * fontSize * 0.62
        : 0
    const nextUsed = used + (shown.length > 0 ? gap : 0) + tagW
    if (nextUsed + plusReserve > budgetPx) break
    shown.push(tag)
    used = nextUsed
  }

  // If even the first tag exceeds budgetPx, try a readable truncated `#prefix…` instead of emitting an orphan `+N`.
  if (shown.length === 0) {
    const first = tags[0]!
    const remainingAfter = tags.length - 1
    const plusReserve =
      remainingAfter > 0
        ? gap + `+${remainingAfter}`.length * fontSize * 0.62
        : 0
    const availableForFirst = budgetPx - plusReserve
    const maxChars = Math.floor(availableForFirst / monoCharPx) - 2 // reserve `#` and `…`
    if (maxChars < 3) {
      return { shown: [] as string[], extra: 0 }
    }
    return {
      shown: [`${first.slice(0, maxChars)}…`],
      extra: remainingAfter,
    }
  }

  return {
    shown,
    extra: tags.length - shown.length,
  }
}

async function readCardImage(imagePath: string) {
  const data = await readFile(imagePath)
  const { width, height, type } = imageSize(data)
  if (!width || !height || (type !== "png" && type !== "jpg")) {
    throw new Error(`分享卡片图片只支持 PNG 与 JPEG：${imagePath}`)
  }
  const scale = Math.min(1, imageMaxWidth / width, imageMaxHeight / height)
  return {
    data,
    source: `data:image/${type === "png" ? "png" : "jpeg"};base64,${data.toString("base64")}`,
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  }
}

async function buildBatchFonts(cards: readonly ShareCardContent[]) {
  const owners = cards.map((c) => c.ownerName).join("")
  const hosts = cards.map((c) => `· ${c.siteHost}`).join("")
  const articleTitles = cards
    .filter((c) => c.kind === "article")
    .map((c) => c.title)
    .join("")
  const coverTitles = cards
    .filter((c) => c.kind === "cover")
    .map((c) => c.title)
    .join("")
  const subtitles = cards
    .filter((c) => c.kind === "cover")
    .map((c) => c.subtitle)
    .join("")
  const articleMeta = cards
    .filter((c) => c.kind === "article")
    .map((c) =>
      [
        c.date,
        ...(c.tags ?? []).map((t) => `#${t}`),
        c.ai ? "AI 执笔" : "",
      ].join(" "),
    )
    .join(" ")
  const hasAi = cards.some((c) => c.kind === "article" && c.ai)
  const allTitles = `${articleTitles}${coverTitles}…`

  const [ss400, ss500, ss600, ss700, wk400, wk500, mono400, mono500] =
    await Promise.all([
      subsetCardFont(fontPaths.sourceSans3, `${hosts}${subtitles}`, {
        wght: 400,
      }),
      subsetCardFont(fontPaths.sourceSans3, `${articleTitles}…`, {
        wght: 500,
      }),
      subsetCardFont(fontPaths.sourceSans3, `${coverTitles}…`, {
        wght: 600,
      }),
      subsetCardFont(fontPaths.sourceSans3, owners, {
        wght: 700,
      }),
      subsetCardFont(fontPaths.wenKai400, `${subtitles}${articleMeta}…`),
      subsetCardFont(
        fontPaths.wenKai500,
        `${allTitles}${owners}${hasAi ? "AI 执笔" : ""}`,
      ),
      subsetCardFont(fontPaths.paperMono, `${articleMeta}+0123456789…`, {
        wght: 400,
      }),
      subsetCardFont(fontPaths.paperMono, hasAi ? "AI " : " ", {
        wght: 500,
      }),
    ])

  const fonts: SatoriFont[] = [
    { name: "Source Sans 3", weight: 400, data: ss400 },
    { name: "Source Sans 3", weight: 500, data: ss500 },
    { name: "Source Sans 3", weight: 600, data: ss600 },
    { name: "Source Sans 3", weight: 700, data: ss700 },
    { name: "LXGW WenKai", weight: 400, data: wk400 },
    { name: "LXGW WenKai", weight: 500, data: wk500 },
    { name: "Paper Mono", weight: 400, data: mono400 },
    { name: "Paper Mono", weight: 500, data: mono500 },
  ]
  return fonts
}

function renderBrandHeader(ownerName: string, siteHost: string) {
  const size = 29
  return h("div", { display: "flex", alignItems: "center", gap: 12 }, [
    h(
      "div",
      {
        display: "flex",
        position: "relative",
        alignItems: "center",
        padding: "0 4px",
      },
      [
        svgNode(
          "0 0 100 20",
          Math.round(size * 1.48),
          Math.round(size * 0.52),
          pathNode(doodleStroke.marker, {
            fill: "none",
            stroke: palette.yellow,
            strokeWidth: 13,
            strokeLinecap: "round",
            opacity: 0.9,
          }),
          { position: "absolute", left: -4, bottom: -2 },
          { preserveAspectRatio: "none" },
        ),
        h(
          "span",
          {
            fontFamily: "Source Sans 3, LXGW WenKai",
            fontWeight: 700,
            fontSize: size,
            lineHeight: 1,
            color: palette.ink,
            position: "relative",
          },
          ownerName,
        ),
        svgNode(
          "0 0 22 18",
          20,
          16,
          pathNode(doodleStroke.sparkle, {
            fill: "none",
            stroke: palette.pink,
            strokeWidth: 2.4,
            strokeLinecap: "round",
          }),
          { position: "absolute", right: -16, top: -9 },
        ),
      ],
    ),
    h(
      "span",
      {
        fontFamily: "Source Sans 3",
        fontWeight: 400,
        fontSize: Math.round(size * 0.8),
        color: palette.muted,
        marginLeft: 10,
      },
      `·  ${siteHost}`,
    ),
  ])
}

function renderAiBadge(fontSize: number) {
  return h(
    "div",
    {
      display: "flex",
      position: "relative",
      alignItems: "center",
      padding: "3px 8px",
      transform: "rotate(-1.5deg)",
    },
    [
      svgNode(
        "0 0 100 20",
        98,
        21,
        pathNode(doodleStroke.marker, {
          fill: "none",
          stroke: palette.yellow,
          strokeWidth: 15,
          strokeLinecap: "round",
          opacity: 0.85,
        }),
        { position: "absolute", left: -3, bottom: 0 },
        { preserveAspectRatio: "none" },
      ),
      h(
        "span",
        {
          position: "relative",
          fontFamily: "Paper Mono, LXGW WenKai",
          fontWeight: 500,
          fontSize,
          lineHeight: 1.15,
          color: palette.ink,
        },
        "AI 执笔",
      ),
      svgNode(
        "0 0 22 18",
        15,
        12,
        pathNode(doodleStroke.sparkle, {
          fill: "none",
          stroke: palette.orange,
          strokeWidth: 2.5,
          strokeLinecap: "round",
        }),
        { position: "absolute", right: -8, top: -6 },
      ),
    ],
  )
}

function renderArticleMeta(
  date: string,
  ai: boolean,
  tags: readonly string[],
  maxWidth: number,
) {
  const narrow = maxWidth < 600
  const fontSize = narrow ? 20 : 22
  const gap = 24
  const tagGap = narrow ? 14 : 20
  const dateW = date.length * fontSize * 0.62
  // Account for AI badge text + right-extending orange sparkle overhang.
  const aiW = ai ? 116 : 0
  const remainingForTags = Math.max(
    0,
    maxWidth - dateW - (ai ? gap + aiW : 0) - gap,
  )
  const { shown, extra } = fitVisibleTags(
    tags,
    remainingForTags,
    fontSize,
    tagGap,
  )

  return h("div", { display: "flex", alignItems: "center", gap, maxWidth }, [
    h(
      "span",
      {
        fontFamily: "Paper Mono",
        fontWeight: 400,
        fontSize,
        color: palette.muted,
      },
      date,
    ),
    ...(ai ? [renderAiBadge(narrow ? 18 : 19)] : []),
    ...(shown.length > 0
      ? [
          h("div", { display: "flex", alignItems: "center", gap: tagGap }, [
            ...shown.map((tag) =>
              h(
                "span",
                {
                  fontFamily: "Paper Mono, LXGW WenKai",
                  fontWeight: 400,
                  fontSize,
                  color: palette.muted,
                },
                `#${tag}`,
              ),
            ),
            ...(extra > 0
              ? [
                  h(
                    "span",
                    {
                      fontFamily: "Paper Mono",
                      fontWeight: 400,
                      fontSize: fontSize - 2,
                      color: palette.muted,
                      opacity: 0.78,
                    },
                    `+${extra}`,
                  ),
                ]
              : []),
          ]),
        ]
      : []),
  ])
}

// Peeking mascot matching app/components/backdrop/DoodleBuddy.vue.
function renderDoodleBuddy() {
  return svgNode(
    "0 0 90 84",
    136,
    127,
    [
      pathNode("M18 84 C 12 60, 16 26, 42 22 C 68 18, 76 52, 70 84", {
        fill: palette.yellow,
        stroke: palette.ink,
        strokeWidth: 2.4,
        strokeLinecap: "round",
        strokeLinejoin: "round",
      }),
      pathNode("M42 22 C 39 14, 45 11, 43 4 M43 9 C 47 6, 51 8, 52 5", {
        fill: "none",
        stroke: palette.green,
        strokeWidth: 2.8,
        strokeLinecap: "round",
        strokeLinejoin: "round",
      }),
      ellipseNode({ cx: 35, cy: 45, rx: 3, ry: 4.2, fill: palette.ink }),
      ellipseNode({ cx: 52, cy: 44, rx: 3, ry: 4.2, fill: palette.ink }),
      circleNode({ cx: 28, cy: 54, r: 4, fill: palette.pink, opacity: 0.7 }),
      circleNode({ cx: 60, cy: 53, r: 4, fill: palette.pink, opacity: 0.7 }),
      pathNode("M38 55 C 41 59, 46 59, 49 55", {
        fill: "none",
        stroke: palette.ink,
        strokeWidth: 2.3,
        strokeLinecap: "round",
      }),
      pathNode("M19 62 C 10 64, 6 70, 7 76", {
        fill: "none",
        stroke: palette.ink,
        strokeWidth: 2.3,
        strokeLinecap: "round",
      }),
      pathNode("M69 60 C 78 55, 83 47, 81 39", {
        fill: "none",
        stroke: palette.ink,
        strokeWidth: 2.3,
        strokeLinecap: "round",
      }),
    ],
    { position: "absolute", right: 54, bottom: -10 },
  )
}

interface WallpaperMark {
  shape: BackdropShape
  x: number
  y: number
  scale: number
  rot: number
}

const wallpaperMarks: readonly WallpaperMark[] = [
  { shape: "star", x: 430, y: 112, scale: 0.92, rot: -16 },
  { shape: "cloud", x: 675, y: 120, scale: 0.96, rot: 10 },
  { shape: "flower", x: 685, y: 508, scale: 0.9, rot: 18 },
  { shape: "blossom", x: 785, y: 448, scale: 0.94, rot: -14 },
  { shape: "loop", x: 912, y: 96, scale: 1.12, rot: -18 },
  { shape: "star", x: 1038, y: 138, scale: 1.18, rot: 14 },
  { shape: "zigzag", x: 1146, y: 78, scale: 0.98, rot: -20 },
  { shape: "spiral", x: 958, y: 242, scale: 1.1, rot: 12 },
  { shape: "cloud", x: 1098, y: 256, scale: 1.08, rot: -10 },
  { shape: "flower", x: 882, y: 356, scale: 0.98, rot: 22 },
  { shape: "notes", x: 1018, y: 364, scale: 1.06, rot: 14 },
  { shape: "lightning", x: 1142, y: 382, scale: 0.98, rot: -15 },
  { shape: "paw", x: 916, y: 472, scale: 0.98, rot: -12 },
  { shape: "heart", x: 834, y: 188, scale: 0.9, rot: 16 },
]

const crayonStops = [
  palette.yellow,
  palette.orange,
  palette.pink,
  palette.purple,
  palette.blue,
  palette.green,
] as const

function estimateTitleBounds(
  lines: readonly string[],
  fontSize: number,
  lineHeight: number,
  lineGap: number,
): TitleBounds {
  const widestUnits = Math.max(...lines.map((l) => visualWidthUnits(l)), 0)
  const blockH =
    lines.length * fontSize * lineHeight +
    Math.max(0, lines.length - 1) * lineGap
  // Title sits vertically centered between top brand row (~98px) and bottom meta row (~520px).
  const centerY = (padTop + 34 + (shareCardHeight - padBottom - 26)) / 2
  const clearance = 38
  return {
    right: padX + Math.round(widestUnits * fontSize) + clearance,
    top: Math.round(centerY - blockH / 2) - clearance,
    bottom: Math.round(centerY + blockH / 2) + clearance,
  }
}

function renderWallpaperLayer(hasImage: boolean, titleBounds?: TitleBounds) {
  const spotX = 1030
  const spotY = 185
  const spotR = 215

  const children: NodeChild[] = []
  for (const m of wallpaperMarks) {
    if (hasImage && m.x > 640 && m.y > 70 && m.y < 560) continue

    // Any mark overlapping the actual rendered title bounding box stays whisper-faint pencil gray.
    const hitsTitle =
      titleBounds !== undefined &&
      m.x <= titleBounds.right &&
      m.y >= titleBounds.top &&
      m.y <= titleBounds.bottom
    const inMid = m.x >= 260 && m.x <= 845

    let strokeColor: string = palette.muted
    let opacity = hasImage ? 0.085 : hitsTitle || inMid ? 0.075 : 0.16
    let strokeWidth = 2.2

    if (!hasImage && !hitsTitle) {
      const dist = Math.hypot(m.x - spotX, m.y - spotY)
      if (dist < spotR) {
        const strength = 1 - dist / spotR
        const t = Math.max(
          0,
          Math.min(1, ((m.x - 850) * 0.65 + (m.y - 50) * 0.75) / 340),
        )
        strokeColor =
          crayonStops[
            Math.min(crayonStops.length - 1, Math.floor(t * crayonStops.length))
          ]!
        opacity = Number((0.3 + strength * 0.42).toFixed(2))
        strokeWidth = 2.35
      }
    }

    children.push(
      gNode(
        {
          transform: `translate(${m.x} ${m.y}) rotate(${m.rot}) scale(${m.scale}) translate(-24 -24)`,
          fill: "none",
          stroke: strokeColor,
          strokeWidth: Number((strokeWidth / m.scale).toFixed(2)),
          strokeLinecap: "round",
          strokeLinejoin: "round",
          opacity,
        },
        pathNode(backdropShapes[m.shape]),
      ),
    )
  }

  return svgNode(
    `0 0 ${shareCardWidth} ${shareCardHeight}`,
    shareCardWidth,
    shareCardHeight,
    children,
    { position: "absolute", left: 0, top: 0 },
  )
}

async function renderOne(
  content: ShareCardContent,
  fonts: SatoriFont[],
  image?: Awaited<ReturnType<typeof readCardImage>>,
) {
  const hasImage = Boolean(image)
  let root: NodeChild

  if (content.kind === "cover") {
    const titlePx = coverTitleSize(content.title)
    const titleBounds = estimateTitleBounds([content.title], titlePx, 1.12, 0)
    root = h(
      "div",
      {
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        position: "relative",
        boxSizing: "border-box",
        width: "100%",
        height: "100%",
        padding: `${padTop}px ${padX}px ${padBottom}px`,
        backgroundColor: palette.canvas,
        overflow: "hidden",
      },
      [
        renderWallpaperLayer(false, titleBounds),
        renderDoodleBuddy(),
        h("div", { display: "flex", position: "relative" }, [
          renderBrandHeader(content.ownerName, content.siteHost),
        ]),
        h(
          "div",
          {
            fontFamily: "Source Sans 3, LXGW WenKai",
            fontWeight: 600,
            fontSize: titlePx,
            lineHeight: 1.12,
            color: palette.ink,
            position: "relative",
            maxWidth: 960,
            whiteSpace: "nowrap",
            overflow: "hidden",
          },
          content.title,
        ),
        h(
          "div",
          {
            fontFamily: "Source Sans 3, LXGW WenKai",
            fontWeight: 400,
            fontSize: 28,
            color: palette.muted,
            position: "relative",
            maxWidth: 820,
          },
          content.subtitle,
        ),
      ],
    )
  } else {
    const titleColWidth = hasImage ? imageTitleWidth : fullTitleWidth
    const maxLines = hasImage ? 4 : 3
    const titlePx = chooseArticleFontSize(content.title, hasImage)
    const lines = balanceTitleLines(
      content.title,
      titleColWidth,
      titlePx,
      maxLines,
    )
    const titleBounds = estimateTitleBounds(lines, titlePx, 1.24, 6)

    const leftCol = h(
      "div",
      {
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        position: "relative",
        width: titleColWidth,
        height: "100%",
        overflow: "hidden",
      },
      [
        h("div", { display: "flex" }, [
          renderBrandHeader(content.ownerName, content.siteHost),
        ]),
        h(
          "div",
          { display: "flex", flexDirection: "column", gap: 6 },
          lines.map((line) =>
            h(
              "div",
              {
                fontFamily: "Source Sans 3, LXGW WenKai",
                fontWeight: 500,
                fontSize: titlePx,
                lineHeight: 1.24,
                color: palette.ink,
                whiteSpace: "nowrap",
                overflow: "hidden",
              },
              line,
            ),
          ),
        ),
        renderArticleMeta(
          content.date,
          Boolean(content.ai),
          content.tags ?? [],
          hasImage ? imageTitleWidth : 820,
        ),
      ],
    )

    const rightContent: NodeChild[] = image
      ? [
          h(
            "div",
            {
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              position: "relative",
              width: imageColumnWidth,
              height: "100%",
              paddingBottom: 34,
            },
            [
              h(
                "div",
                {
                  display: "flex",
                  backgroundColor: palette.paper,
                  border: "1px solid rgba(17, 17, 17, 0.16)",
                  borderRadius: 10,
                  overflow: "hidden",
                },
                [
                  h("img", { display: "block" }, undefined, {
                    src: image.source,
                    width: image.width,
                    height: image.height,
                  }),
                ],
              ),
            ],
          ),
          renderDoodleBuddy(),
        ]
      : [renderDoodleBuddy()]

    root = h(
      "div",
      {
        display: "flex",
        alignItems: "center",
        justifyContent: hasImage ? "space-between" : "flex-start",
        position: "relative",
        boxSizing: "border-box",
        width: "100%",
        height: "100%",
        padding: `${padTop}px ${padX}px ${padBottom}px`,
        backgroundColor: palette.canvas,
        overflow: "hidden",
      },
      [renderWallpaperLayer(hasImage, titleBounds), leftCol, ...rightContent],
    )
  }

  const svg = await satori(root as Parameters<typeof satori>[0], {
    width: shareCardWidth,
    height: shareCardHeight,
    fonts,
  })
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
      const image =
        content.kind === "article" && content.imagePath
          ? await readCardImage(content.imagePath)
          : undefined
      let keyPath: string | undefined
      if (useCache) {
        const hash = createHash("sha256")
          .update("v2")
          .update(fingerprint)
          .update(JSON.stringify(content))
        if (image) hash.update(image.data)
        keyPath = join(cacheDir, `${hash.digest("hex")}.png`)
        const cached = await readFile(keyPath).catch(() => undefined)
        if (cached && cached.length > 0) {
          results[index] = cached
          return
        }
      }
      missing.push({ index, content, image, keyPath })
    }),
  )

  if (missing.length > 0) {
    const fonts = await buildBatchFonts(missing.map((m) => m.content))
    if (useCache) await mkdir(cacheDir, { recursive: true })
    await Promise.all(
      missing.map(async ({ index, content, image, keyPath }) => {
        const png = await renderOne(content, fonts, image)
        results[index] = png
        if (keyPath) {
          const tmpPath = `${keyPath}.${randomBytes(4).toString("hex")}.tmp`
          await writeFile(tmpPath, png)
          await rename(tmpPath, keyPath)
        }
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
