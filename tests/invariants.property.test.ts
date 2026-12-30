import assert from "node:assert/strict"
import {
  mkdtemp,
  mkdir,
  readFile,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, relative, resolve } from "node:path"
import { describe, test } from "node:test"
import {
  backdropShapeNames,
  backdropShapes,
  wallpaperTileSize,
  wallpaperTileUrl,
} from "../app/components/backdrop/wallpaper-tile.ts"
import { resolveStorageBackdropMotion } from "../app/composables/useBackdropMotion.ts"
import { computeTapedCardPose } from "../app/composables/useTapedCardMotion.ts"
import { imageSize } from "image-size"
import {
  isExistingCalendarDate,
  validateContentPosts,
} from "../modules/content-posts.ts"
import {
  balanceTitleLines,
  chooseArticleFontSize,
  fitVisibleTags,
  renderShareCards,
  shareCardHeight,
  shareCardWidth,
  visualWidthUnits,
} from "../modules/share-cards/render-share-card.ts"
import { formatUnicodeRanges } from "../modules/theme-font-subsets.ts"
import { escapeXml, formatRfc822Date } from "../server/routes/feed.xml.ts"

const root = resolve(import.meta.dirname, "..")

function makeRng(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function isProlepticLeapYear(year: number) {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
}

function wrappedDist(ax: number, ay: number, bx: number, by: number) {
  const dx = Math.abs(ax - bx)
  const dy = Math.abs(ay - by)
  return Math.hypot(
    Math.min(dx, wallpaperTileSize - dx),
    Math.min(dy, wallpaperTileSize - dy),
  )
}

function extractCssVars(block: string) {
  return [...block.matchAll(/(--[a-z0-9-]+):/g)].map((m) => m[1]!)
}

describe("Implicit invariants: formal proofs & counterexample regressions", () => {
  test("I1 / CE-1: proleptic Gregorian calendar dates (0000..9999) and RFC 822 padding", () => {
    const monthDays = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
    assert.equal(isExistingCalendarDate("0000-02-29"), true)
    assert.equal(isExistingCalendarDate("0001-02-29"), false)
    assert.equal(isExistingCalendarDate("0004-02-29"), true)
    assert.equal(isExistingCalendarDate("1900-02-29"), false)
    assert.equal(isExistingCalendarDate("2000-02-29"), true)

    const rng = makeRng(101)
    for (let i = 0; i < 300; i++) {
      const y = Math.floor(rng() * 10000)
      const m = Math.floor(rng() * 14) // includes 0 and 13
      const d = Math.floor(rng() * 33) // includes 0 and 32
      const str = `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`
      const maxDay =
        m >= 1 && m <= 12
          ? m === 2 && isProlepticLeapYear(y)
            ? 29
            : monthDays[m - 1]!
          : 0
      const expected = m >= 1 && m <= 12 && d >= 1 && d <= maxDay
      assert.equal(isExistingCalendarDate(str), expected, `Mismatch for ${str}`)
      if (expected) {
        const rfc = formatRfc822Date(str)
        assert.match(
          rfc,
          /^(?:Sun|Mon|Tue|Wed|Thu|Fri|Sat), \d{2} (?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{4} 00:00:00 GMT$/,
          `Malformed RFC 822 date for ${str}: ${rfc}`,
        )
        assert.ok(rfc.includes(` ${String(y).padStart(4, "0")} 00:00:00 GMT`))
      }
    }
  })

  test("I2–I5 / CE-2..5: content validator handles symlinks, hidden symlinks, relative dirs, and escaped refs", async () => {
    const sandbox = await mkdtemp(join(tmpdir(), "ayingott-inv-"))
    try {
      // CE-2: broken symlink as share-card image reports symlink error without crashing ENOENT
      const d2 = join(sandbox, "ce2")
      await mkdir(join(d2, "posts/sym"), { recursive: true })
      await symlink("/nonexistent/file.png", join(d2, "posts/sym/cover.png"))
      await writeFile(
        join(d2, "posts/sym/index.md"),
        "---\ntitle: T\ndescription: D\ndate: 2026-01-01\nimage: ./cover.png\n---\n\nHi\n",
      )
      const r2 = await validateContentPosts(d2)
      assert.ok(r2.errors.some((e) => e.includes("符号链接")))

      // CE-3: hidden symlink under content/posts/.secret-link is rejected
      const d3 = join(sandbox, "ce3")
      await mkdir(join(d3, "posts"), { recursive: true })
      await symlink(sandbox, join(d3, "posts/.secret-link"))
      const r3 = await validateContentPosts(d3)
      assert.ok(r3.errors.some((e) => e.includes("符号链接")))

      // CE-4: relative contentDirectory accepts valid local image identically to absolute path
      const d4 = join(sandbox, "ce4")
      await mkdir(join(d4, "posts/rel"), { recursive: true })
      await writeFile(join(d4, "posts/rel/a.png"), "stub")
      await writeFile(
        join(d4, "posts/rel/index.md"),
        "---\ntitle: T\ndescription: D\ndate: 2026-01-01\n---\n\n![alt](./a.png)\n",
      )
      const absRes = await validateContentPosts(d4)
      const relRes = await validateContentPosts(relative(process.cwd(), d4))
      assert.deepEqual(absRes.errors, [])
      assert.deepEqual(relRes.errors, [])

      // CE-5: escaped literal \![alt][ref] is allowed; unescaped ![alt][ref] & \\![alt][ref] fail
      const d5 = join(sandbox, "ce5")
      await mkdir(join(d5, "posts/esc"), { recursive: true })
      await writeFile(
        join(d5, "posts/esc/index.md"),
        "---\ntitle: T\ndescription: D\ndate: 2026-01-01\n---\n\nEscaped: \\![alt][ref] and ![alt]\\[ref]\n",
      )
      const r5ok = await validateContentPosts(d5)
      assert.deepEqual(r5ok.errors, [])

      await writeFile(
        join(d5, "posts/esc/index.md"),
        "---\ntitle: T\ndescription: D\ndate: 2026-01-01\n---\n\nUnescaped: \\\\![alt][missing-ref]\n",
      )
      const r5bad = await validateContentPosts(d5)
      assert.ok(
        r5bad.errors.some((e) => e.includes("未定义的图片引用：missing-ref")),
      )

      // I6-CommonMark: duplicate link definitions obey first-definition-wins (reverse pre-order DFS proof)
      const d6 = join(sandbox, "ce6")
      await mkdir(join(d6, "posts/dupdef"), { recursive: true })
      await writeFile(join(d6, "posts/dupdef/real.png"), "stub")
      await writeFile(
        join(d6, "posts/dupdef/index.md"),
        "---\ntitle: T\ndescription: D\ndate: 2026-01-01\n---\n\n![ok][img]\n\n[img]: ./real.png\n\n[img]: ./missing.png\n",
      )
      const r6 = await validateContentPosts(d6)
      assert.deepEqual(r6.errors, [])
    } finally {
      await rm(sandbox, { recursive: true, force: true })
    }
  })

  test("I6 / CE-6: wallpaper tile avoids nearby same-shape duplicates and bounds edge reach", () => {
    // Analytical reach proof: all 11 shapes' control points + half-stroke (1.1px) <= doodleReach (34px)
    for (const [name, pathD] of Object.entries(backdropShapes)) {
      const nums = [...pathD.matchAll(/-?\d+(?:\.\d+)?/g)].map(Number)
      for (let i = 0; i < nums.length; i += 2) {
        const radius = Math.hypot(nums[i]! - 24, nums[i + 1]! - 24) + 1.1
        assert.ok(radius <= 34, `${name} exceeds doodleReach: ${radius}`)
      }
    }

    const pathToShape = new Map<string, string>(
      backdropShapeNames.map((n) => [backdropShapes[n], n]),
    )

    for (let seed = 1; seed <= 300; seed++) {
      const url = wallpaperTileUrl(makeRng(seed))
      assert.ok(url.startsWith('url("data:image/svg+xml,'))
      assert.ok(url.endsWith('")'))
      const svg = decodeURIComponent(
        url.slice('url("data:image/svg+xml,'.length, -2),
      )
      const doodles: { x: number; y: number; shape: string }[] = []
      const re =
        /translate\(([-\d.]+) ([-\d.]+)\) scale\(([-\d.]+)\)[^<]+<path d='([^']+)'/g
      for (const m of svg.matchAll(re)) {
        const cx = Number(m[1]) + (48 * Number(m[3])) / 2
        const cy = Number(m[2]) + (48 * Number(m[3])) / 2
        if (
          cx >= -0.2 &&
          cx < wallpaperTileSize - 0.2 &&
          cy >= -0.2 &&
          cy < wallpaperTileSize - 0.2
        ) {
          doodles.push({ x: cx, y: cy, shape: pathToShape.get(m[4]!)! })
        }
      }
      assert.ok(doodles.length >= 20 && doodles.length <= 26)
      for (let i = 0; i < doodles.length; i++) {
        for (let j = i + 1; j < doodles.length; j++) {
          if (doodles[i]!.shape === doodles[j]!.shape) {
            const d = wrappedDist(
              doodles[i]!.x,
              doodles[i]!.y,
              doodles[j]!.x,
              doodles[j]!.y,
            )
            // Allow 0.2px tolerance for toFixed(1) SVG coordinate rounding.
            assert.ok(
              d >= 72 * 1.6 - 0.2,
              `Seed ${seed}: nearby duplicate ${doodles[i]!.shape} at distance ${d.toFixed(2)}`,
            )
          }
        }
      }
    }
  })

  test("I7: escapeXml emits strictly XML 1.0 §2.2 Char codepoints with all markup escaped", () => {
    const rng = makeRng(707)
    const specials = [
      "\u0000",
      "\u0008",
      "\u0009",
      "\u000a",
      "\u000b",
      "\u000c",
      "\u000d",
      "\u001f",
      "\ud800",
      "\udfff",
      "\ufffe",
      "\uffff",
      "&",
      "<",
      ">",
      '"',
      "'",
      "A",
      "文",
      "🎉",
    ]
    for (let trial = 0; trial < 300; trial++) {
      const len = Math.floor(rng() * 40)
      const input = Array.from(
        { length: len },
        () => specials[Math.floor(rng() * specials.length)]!,
      ).join("")
      const out = escapeXml(input)
      // Verify no forbidden XML 1.0 characters remain
      for (const ch of out) {
        const cp = ch.codePointAt(0)!
        const ok =
          cp === 0x9 ||
          cp === 0xa ||
          cp === 0xd ||
          (cp >= 0x20 && cp <= 0xd7ff) ||
          (cp >= 0xe000 && cp <= 0xfffd) ||
          (cp >= 0x10000 && cp <= 0x10ffff)
        assert.ok(ok, `Forbidden XML 1.0 char U+${cp.toString(16)}`)
      }
      // Verify no raw < > " ' remain and every & starts a valid predefined entity
      assert.doesNotMatch(out, /[<>"']/)
      assert.doesNotMatch(out, /&(?!amp;|lt;|gt;|quot;|apos;)/)
    }
  })

  test("I8 / CE-7: cross-tab localStorage.clear() (key === null) resets backdrop motion to animated", () => {
    assert.equal(
      resolveStorageBackdropMotion({ key: null, newValue: null }),
      "animated",
    )
    assert.equal(
      resolveStorageBackdropMotion({ key: "other-key", newValue: "static" }),
      undefined,
    )
    assert.equal(
      resolveStorageBackdropMotion({
        key: "ayingott-backdrop-motion",
        newValue: "static",
      }),
      "static",
    )
    assert.equal(
      resolveStorageBackdropMotion({
        key: "ayingott-backdrop-motion",
        newValue: null,
      }),
      "animated",
    )
  })

  test("I9: ThemeSwitcher ink-blot Catmull-Rom spline strictly covers farthest viewport corner", () => {
    const offsets = [
      0.07, -0.05, 0.1, -0.08, 0.04, 0.09, -0.06, 0.05, -0.09, 0.03, 0.08,
      -0.04,
    ]
    const R = (1 / (1 + Math.min(...offsets))) * 1.1
    const pts = offsets.map((off, i) => {
      const a = (i / offsets.length) * Math.PI * 2
      return [Math.cos(a) * R * (1 + off), Math.sin(a) * R * (1 + off)] as const
    })
    const at = (i: number) => pts[(i + pts.length) % pts.length]!
    let minRatio = Infinity
    for (let i = 0; i < pts.length; i++) {
      const [x0, y0] = at(i - 1)
      const [x1, y1] = at(i)
      const [x2, y2] = at(i + 1)
      const [x3, y3] = at(i + 2)
      const cx1 = x1 + (x2 - x0) / 6
      const cy1 = y1 + (y2 - y0) / 6
      const cx2 = x2 - (x3 - x1) / 6
      const cy2 = y2 - (y3 - y1) / 6
      for (let s = 0; s <= 500; s++) {
        const t = s / 500
        const mt = 1 - t
        const x =
          mt ** 3 * x1 +
          3 * mt ** 2 * t * cx1 +
          3 * mt * t ** 2 * cx2 +
          t ** 3 * x2
        const y =
          mt ** 3 * y1 +
          3 * mt ** 2 * t * cy1 +
          3 * mt * t ** 2 * cy2 +
          t ** 3 * y2
        minRatio = Math.min(minRatio, Math.hypot(x, y))
      }
    }
    assert.ok(
      minRatio > 1.09,
      `Expected coverage margin > 1.09, got ${minRatio}`,
    )
  })

  test("I11 / CE-8: computeTapedCardPose stays finite and bounded even with NaN CSS inputs", () => {
    const rng = makeRng(111)
    for (let i = 0; i < 300; i++) {
      const theta = (rng() - 0.5) * 0.2
      const pose = computeTapedCardPose({
        dx: (rng() - 0.5) * 800,
        dy: (rng() - 0.5) * 600,
        width: 100 + rng() * 500,
        height: 60 + rng() * 350,
        matrix: {
          a: Math.cos(theta),
          b: Math.sin(theta),
          c: -Math.sin(theta),
          d: Math.cos(theta),
        },
        anchorX: i % 5 === 0 ? Number.NaN : rng() * 300,
        restingTurn: i % 7 === 0 ? Number.NaN : (rng() - 0.5) * 2,
      })!
      assert.ok(pose)
      for (const value of Object.values(pose)) {
        assert.ok(
          Number.isFinite(value),
          `Non-finite pose value: ${JSON.stringify(pose)}`,
        )
      }
      assert.ok(pose.lift >= 0.35 - 1e-9 && pose.lift <= 1 + 1e-9)
      assert.ok(pose.pitch >= 0.84 - 1e-9 && pose.pitch <= 2.84 + 1e-9)
      assert.ok(pose.yaw >= -3 - 1e-9 && pose.yaw <= 3 + 1e-9)
    }
  })

  test("I12: formatUnicodeRanges is exact, minimal, and strictly ordered", () => {
    const rng = makeRng(1212)
    for (let trial = 0; trial < 200; trial++) {
      const chars: string[] = []
      const n = 1 + Math.floor(rng() * 40)
      for (let i = 0; i < n; i++) {
        chars.push(String.fromCodePoint(0x4e00 + Math.floor(rng() * 80)))
      }
      const rangeStr = formatUnicodeRanges(chars)
      const expanded = new Set<number>()
      let prevEnd = -1
      for (const part of rangeStr.split(",")) {
        const m = /^U\+([0-9a-f]+)(?:-([0-9a-f]+))?$/.exec(part)
        assert.ok(m, `Invalid range token: ${part}`)
        const start = Number.parseInt(m[1]!, 16)
        const end = m[2] ? Number.parseInt(m[2], 16) : start
        assert.ok(
          start > prevEnd + 1,
          "Ranges must be strictly ascending and non-adjacent",
        )
        assert.ok(end >= start)
        for (let cp = start; cp <= end; cp++) expanded.add(cp)
        prevEnd = end
      }
      const expected = new Set(chars.map((c) => c.codePointAt(0)!))
      assert.deepEqual(expanded, expected)
    }
  })

  test("I13 / CE-9 & I14: PostList groups by year without duplicate IDs; site-palette covers dark tokens", async () => {
    const postList = await readFile(
      resolve(root, "app/components/posts/PostList.vue"),
      "utf8",
    )
    assert.match(postList, /new Map<string/)

    const palette = await readFile(
      resolve(root, "app/assets/site-palette.css"),
      "utf8",
    )
    const blocks = [
      ...palette.matchAll(/^\s*(:root,\s*\.dark|:root|\.dark)\s*\{([^}]+)\}/gm),
    ]
    const rootOnlyBlock = blocks.find((b) => b[1] === ":root")?.[2] ?? ""
    const darkOnlyBlock = blocks.find((b) => b[1] === ".dark")?.[2] ?? ""
    assert.ok(extractCssVars(rootOnlyBlock).length > 15)
    assert.deepEqual(
      extractCssVars(rootOnlyBlock),
      extractCssVars(darkOnlyBlock),
    )
  })

  test("I15: ProsePre copy button and PostToc preserve accessibility and Mermaid split", async () => {
    const prosePre = await readFile(
      resolve(root, "app/components/content/ProsePre.vue"),
      "utf8",
    )
    assert.match(
      prosePre,
      /<PostMermaidDiagram\s+v-if="language === 'mermaid'"/,
    )
    assert.match(prosePre, /aria-live="polite"/)
    assert.match(prosePre, /<DoodleFocusRing/)
    assert.match(prosePre, /复制代码/)
    assert.match(prosePre, /已复制/)
    assert.match(prosePre, /\.replace\(\/\\n\$\/,\s*""\)/)
    assert.match(
      prosePre,
      /previousFocus\?\.focus\(\{\s*preventScroll:\s*true\s*\}\)/,
    )
    assert.match(prosePre, /\.code-copy-button:focus-visible/)

    const articleCss = await readFile(
      resolve(root, "app/assets/article-content.css"),
      "utf8",
    )
    assert.match(articleCss, /width:\s*max-content;/)
    assert.match(articleCss, /min-width:\s*100%;/)
    assert.match(articleCss, /padding:\s*1rem 3\.25rem 1rem 1\.25rem;/)

    const postToc = await readFile(
      resolve(root, "app/components/posts/PostToc.vue"),
      "utf8",
    )
    assert.match(postToc, /flatLinks\.value\.length >= 3/)
    assert.match(postToc, /aria-label="文章目录"/)
    assert.match(postToc, /aria-current=/)
    assert.match(postToc, /data-shifted/)
    assert.match(postToc, /:inert=/)
    assert.match(postToc, /max\(6rem,/)
    assert.match(postToc, /<Teleport\s+to="body">/)
    assert.match(postToc, /defineAsyncComponent/)
    assert.match(postToc, /<DoodleFocusRing/)

    const postTocSheet = await readFile(
      resolve(root, "app/components/posts/PostTocSheet.vue"),
      "utf8",
    )
    assert.match(postTocSheet, /from "@setomi\/vue"/)
    assert.match(postTocSheet, /label="文章目录"/)
    assert.match(postTocSheet, /:grabber="false"/)
    assert.match(postTocSheet, /:frosted="false"/)
    assert.match(postTocSheet, /background="var\(--surface-canvas\)"/)
    assert.match(postTocSheet, /<DoodleFocusRing/)

    // Keep comments in app/ in English across HTML, block, and line comments to avoid site font subset bloat.
    const cjkOrPunct = /[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]/
    const commentRegex = /<!--[\s\S]*?-->|\/\*[\s\S]*?\*\/|(?<![:\\])\/\/.*/g
    for (const [name, src] of [
      ["ProsePre.vue", prosePre],
      ["PostToc.vue", postToc],
      ["PostTocSheet.vue", postTocSheet],
    ] as const) {
      const comments = src.match(commentRegex) ?? []
      for (const comment of comments) {
        assert.doesNotMatch(
          comment,
          cjkOrPunct,
          `Chinese characters in ${name} comment bloat site font subset: ${comment}`,
        )
      }
    }

    const buddy = await readFile(
      resolve(root, "app/components/backdrop/DoodleBuddy.vue"),
      "utf8",
    )
    assert.match(buddy, /@media\s*\(width\s*<\s*80rem\)/)
    assert.match(buddy, /bottom:\s*10rem;/)
  })

  test("I16: share-card wrapping, tag budget, and PNG rendering hold across article and cover variants", async () => {
    const noStart = new Set("，。、：；！？）”’」』》】.,:;!?)]")
    const noEnd = new Set("（“‘「『《【([")

    // 14-char title fits on one 68px line across the 1020px full-width column.
    const single = balanceTitleLines(
      "人们正在为亲自参与的过程付费",
      1020,
      chooseArticleFontSize("人们正在为亲自参与的过程付费", false),
      3,
    )
    assert.deepEqual(single, ["人们正在为亲自参与的过程付费"])

    // Long title breaks cleanly at Chinese colon with no punctuation at line start/end violations.
    const longTitle = "从纯静态预渲染到零运行时脚本：重新梳理内容管线与字体子集"
    const wrapped = balanceTitleLines(
      longTitle,
      1020,
      chooseArticleFontSize(longTitle, false),
      3,
    )
    assert.equal(wrapped.length, 2)
    assert.equal(wrapped.join(""), longTitle)
    assert.equal(wrapped[0], "从纯静态预渲染到零运行时脚本：")
    assert.equal(wrapped[1], "重新梳理内容管线与字体子集")

    // Over-wide ASCII path / URL / wide uppercase / kinsoku overflow titles strictly obey maxUnits & maxLines.
    const hardCases: readonly [string, number, number, number][] = [
      [
        "排查 content/posts/ai-subscription-and-gacha/index.md 缓存",
        564,
        44,
        4,
      ],
      [
        "https://ayingott.me/posts/ai-subscription-and-gacha-very-long-slug-without-spaces-at-all",
        564,
        44,
        4,
      ],
      ["Measuring Wide Glyphs: WWWW MMMM QQQQ OOOO", 564, 48, 4],
      [
        "一二三四五六七八九十一二三四五六七八九十，一二三四五六七八九十一二三四五六七八九十《一二三四五六七八九十一二三四五六七八九十一二三四五",
        1020,
        48,
        3,
      ],
      [
        "这是一段故意写得特别特别长用来测试三行以上截断兜底逻辑而且末尾带有逗号、顿号与冒号的极端标题测试样例继续拉长确保触发省略号截断",
        564,
        44,
        3,
      ],
      ["单行超长截断测试一二三四五六七八九十一二三四五", 564, 48, 1],
    ]
    for (const [text, widthPx, fontSize, maxLines] of hardCases) {
      const lines = balanceTitleLines(text, widthPx, fontSize, maxLines)
      const maxUnits = (widthPx * 0.96) / fontSize
      assert.ok(
        lines.length >= 1 && lines.length <= maxLines,
        `Line count out of bounds for ${text}: ${lines.length}`,
      )
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i]!
        assert.ok(
          visualWidthUnits(line) <= maxUnits + 0.05,
          `Line exceeds maxUnits (${visualWidthUnits(line).toFixed(2)} > ${maxUnits.toFixed(2)}): ${line}`,
        )
        if (i > 0) {
          assert.ok(
            !noStart.has(line[0]!),
            `Forbidden leading punctuation on line ${i}: ${line}`,
          )
        }
        if (i < lines.length - 1) {
          assert.ok(
            !noEnd.has(line[line.length - 1]!),
            `Forbidden trailing punctuation on line ${i}: ${line}`,
          )
        }
      }
      const last = lines[lines.length - 1]!
      if (last.endsWith("…")) {
        assert.doesNotMatch(
          last,
          /[，。、：；！？（“‘「『《【.,:;!?([\s]…$/,
          `Stray punctuation before ellipsis: ${last}`,
        )
      }
    }

    // Tag budget never exceeds 3 visible tags, conserves count, and never emits an orphan +N without a tag.
    const wideTags = fitVisibleTags(
      ["nuxt", "performance", "fonts", "css", "ssg"],
      620,
    )
    assert.deepEqual(wideTags.shown, ["nuxt", "performance", "fonts"])
    assert.equal(wideTags.extra, 2)

    const narrowTags = fitVisibleTags(
      ["nuxt", "satori", "design", "svg"],
      240,
      20,
      14,
    )
    assert.deepEqual(narrowTags.shown, ["nuxt", "satori"])
    assert.equal(narrowTags.extra, 2)

    const longFirst = fitVisibleTags(
      ["cloudflare-pages-static-prerendering", "css"],
      220,
      20,
      14,
    )
    assert.equal(longFirst.shown.length, 1)
    assert.match(longFirst.shown[0]!, /…$/)
    assert.equal(longFirst.extra, 1)

    const zeroBudget = fitVisibleTags(["ai", "nuxt"], 0)
    assert.deepEqual(zeroBudget, { shown: [], extra: 0 })

    const tinyBudget = fitVisibleTags(["cloudflare-pages"], 40, 20, 14)
    assert.deepEqual(tinyBudget, { shown: [], extra: 0 })

    // End-to-end render across article (no-image + AI + tags), article (with-image), and cover variants.
    const pngs = await renderShareCards(
      [
        {
          kind: "article",
          ownerName: "Lo",
          siteHost: "ayingott.me",
          title: "人们正在为亲自参与的过程付费",
          date: "2026-12-03",
          tags: ["ai", "game", "essay"],
          ai: true,
        },
        {
          kind: "article",
          ownerName: "Lo",
          siteHost: "ayingott.me",
          title: "给 Nicole 重绘一张会呼吸的明暗双色封面",
          date: "2026-11-18",
          tags: ["design", "illustration"],
          imagePath: resolve(
            root,
            "assets/archive/nicole/nicole-floating-still.png",
          ),
        },
        {
          kind: "cover",
          ownerName: "Lo",
          siteHost: "ayingott.me",
          title: "#design-system",
          subtitle: "共 4 篇文章",
        },
      ],
      { cache: false },
    )
    assert.equal(pngs.length, 3)
    for (const png of pngs) {
      const dim = imageSize(png)
      assert.equal(dim.type, "png")
      assert.equal(dim.width, shareCardWidth)
      assert.equal(dim.height, shareCardHeight)
    }
  })
})
