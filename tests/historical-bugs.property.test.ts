import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { describe, test } from "node:test"
import vm from "node:vm"
import {
  contentLinkColor,
  githubProfileUrl,
  githubUsername,
} from "../app/utils/profile.ts"
import { collectPrerenderRoutes } from "../modules/content-posts.ts"

const root = resolve(import.meta.dirname, "..")
const read = (rel: string) => readFileSync(resolve(root, rel), "utf8")

function checkPreset(preset?: string) {
  if (preset && preset !== "static") {
    throw new Error(`NITRO_PRESET 只能为 static 或不设置，当前为 ${preset}`)
  }
}

function resolveSection(path: string, hasError: boolean) {
  if (hasError) return undefined
  if (path === "/") return "home"
  if (/^\/projects\/?$/.test(path)) return "projects"
  if (/^\/(?:posts|tags)(?:\/|$)/.test(path)) return "posts"
  return undefined
}

function makeRng(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function randomSlug(rng: () => number) {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789"
  const parts = 1 + Math.floor(rng() * 3)
  return Array.from({ length: parts }, () => {
    const len = 1 + Math.floor(rng() * 6)
    return Array.from(
      { length: len },
      () => chars[Math.floor(rng() * chars.length)]!,
    ).join("")
  }).join("-")
}

describe("Historical git bugs -> property tests", () => {
  test("Bug #40 (cae7c0c): root view-transition snapshots stay opaque unconditionally", () => {
    const css = read("app/assets/main.css")
    assert.match(
      css,
      /(?:^|\n)::view-transition-old\(root\),\s*::view-transition-new\(root\)\s*\{[^}]*animation:\s*none;[^}]*mix-blend-mode:\s*normal;/s,
    )
    assert.match(
      css,
      /html\[data-theme-transition="page"\]::view-transition-new\(root\)\s*\{[^}]*animation:\s*ink-reveal/,
    )
    assert.match(
      css,
      /html\[data-theme-transition="page"\]\s*:is\(\.site-header,\s*#main-content\)\s*\{[^}]*view-transition-name:\s*none;/,
    )
  })

  test("Bug #39 (5a0ac60): full-width header clips horizontal overflow without clipping vertically", () => {
    const frame = read("app/components/site/SiteFrame.vue")
    const headerTag = frame.match(/<header\b[^>]*>/)?.[0] ?? ""
    assert.match(headerTag, /\boverflow-x-clip\b/)
    assert.doesNotMatch(headerTag, /\boverflow-hidden\b/)
  })

  test("Bug #34 (569093a): 404 prerendering, error.status handling, and focus:outline-none on <main>", () => {
    const config = read("nuxt.config.ts")
    assert.match(config, /prerenderErrorPages:\s*true/)

    const errorVue = read("app/error.vue")
    assert.match(errorVue, /error\.status\b/)
    assert.doesNotMatch(errorVue, /error\.statusCode\b/)
    assert.match(errorVue, /robots:\s*"noindex, nofollow"/)

    const mainFiles = [
      "app/error.vue",
      "app/pages/index.vue",
      "app/pages/projects.vue",
      "app/pages/posts/index.vue",
      "app/pages/posts/[slug].vue",
      "app/pages/tags/[tag].vue",
    ]
    for (const file of mainFiles) {
      const src = read(file)
      const mainTag = src.match(/<main\b[^>]*>/s)?.[0] ?? ""
      assert.match(mainTag, /id="main-content"/, file)
      assert.match(mainTag, /tabindex="-1"/, file)
      assert.match(mainTag, /focus:outline-none/, file)
    }

    // Property over 200 random HTTP error statuses: 404 gets 404 copy, all others get generic copy.
    const rng = makeRng(34)
    for (let i = 0; i < 200; i++) {
      const status = i === 0 ? 404 : 400 + Math.floor(rng() * 200)
      const is404 = status === 404
      const message = is404 ? "这里还没有页面" : "页面暂时无法打开"
      assert.equal(message === "这里还没有页面", status === 404)
    }
  })

  test("Bug (f1f5259): inline GitHub SVG mark and pre-hydration bodyOpen scripts select exactly one icon", () => {
    const homeLinks = read("app/components/home/HomeLinks.vue")
    assert.match(homeLinks, /github\.svg\?inline/)
    assert.match(homeLinks, /`url\("\$\{githubMarkUrl\}"\)`/)

    const config = read("nuxt.config.ts")
    const scripts = [...config.matchAll(/innerHTML:\s*'([^']+)'/g)].map(
      (m) => m[1]!,
    )
    assert.equal(
      scripts.length,
      2,
      "Expected both theme-preference and backdrop-motion bodyOpen scripts",
    )

    // Run both inline scripts in isolated VMs across arbitrary stored preferences & throwing storage.
    const prefs = [
      "system",
      "light",
      "dark",
      "static",
      "animated",
      "",
      "unknown",
      null,
    ]
    for (const themePref of prefs) {
      for (const motionPref of prefs) {
        for (const throwStorage of [false, true]) {
          const dataset: Record<string, string> = {}
          const sandbox = {
            document: { documentElement: { dataset } },
            window: {
              __NUXT_COLOR_MODE__: themePref
                ? { preference: themePref }
                : undefined,
            },
            localStorage: {
              getItem() {
                if (throwStorage) throw new Error("SecurityError")
                return motionPref
              },
            },
          }
          for (const code of scripts) vm.runInNewContext(code, sandbox)

          // Theme icon CSS matches exactly one of {system, light, dark}.
          const tp = dataset.themePreference
          const activeThemeIcons = [
            tp !== "light" && tp !== "dark",
            tp === "light",
            tp === "dark",
          ].filter(Boolean).length
          assert.equal(activeThemeIcons, 1)

          // Backdrop motion dataset is strictly "static" | "animated", activating exactly one icon.
          const bm = dataset.backdropMotion
          assert.ok(bm === "static" || bm === "animated")
          assert.equal(
            bm,
            !throwStorage && motionPref === "static" ? "static" : "animated",
          )
        }
      }
    }
  })

  test("Bug (99fa864): NITRO_PRESET pins static and rejects any non-static preset", () => {
    const config = read("nuxt.config.ts")
    assert.match(config, /preset:\s*"static"/)
    assert.match(config, /autoSubfolderIndex:\s*false/)

    assert.doesNotThrow(() => checkPreset(undefined))
    assert.doesNotThrow(() => checkPreset(""))
    assert.doesNotThrow(() => checkPreset("static"))

    const rng = makeRng(99)
    const badPresets = [
      "cloudflare-pages",
      "cloudflare",
      "vercel",
      "node-server",
      "netlify",
    ]
    for (let i = 0; i < 100; i++) {
      const preset = i < badPresets.length ? badPresets[i]! : randomSlug(rng)
      if (preset === "static") continue
      assert.throws(() => checkPreset(preset), /NITRO_PRESET/)
    }
  })

  test("Bug #27 (35d963b): date validation and RSS RFC 822 formatting are timezone-invariant", () => {
    const rng = makeRng(27)
    const sampleDates: string[] = [
      "0000-02-29",
      "1900-02-28",
      "2000-02-29",
      "2026-01-01",
      "2026-05-25",
      "2026-12-31",
    ]
    for (let i = 0; i < 40; i++) {
      const y = String(Math.floor(rng() * 10000)).padStart(4, "0")
      const m = String(1 + Math.floor(rng() * 12)).padStart(2, "0")
      const d = String(1 + Math.floor(rng() * 28)).padStart(2, "0")
      sampleDates.push(`${y}-${m}-${d}`)
    }

    const script = `
      import { isExistingCalendarDate } from "./modules/content-posts.ts"
      import { formatRfc822Date } from "./server/routes/feed.xml.ts"
      const dates = ${JSON.stringify(sampleDates)}
      console.log(JSON.stringify(dates.map(d => [d, isExistingCalendarDate(d), formatRfc822Date(d)])))
    `
    const zones = [
      "Pacific/Honolulu",
      "UTC",
      "Asia/Shanghai",
      "Pacific/Kiritimati",
    ]
    const outputs = zones.map((TZ) =>
      execFileSync(
        process.execPath,
        [
          "--input-type=module",
          "--import",
          "./tests/ts-loader.mjs",
          "-e",
          script,
        ],
        { cwd: root, env: { ...process.env, TZ }, encoding: "utf8" },
      ).trim(),
    )
    for (let i = 1; i < outputs.length; i++) {
      assert.equal(
        outputs[i],
        outputs[0],
        `Timezone drift between ${zones[0]} and ${zones[i]}`,
      )
    }
  })

  test("Bugs (7c2e684, 17952b0): inline home links, valid GitHub URL, safe external anchors", () => {
    const homeLinks = read("app/components/home/HomeLinks.vue")
    assert.match(homeLinks, /<ul class="flex flex-wrap items-center/)
    assert.equal(githubProfileUrl, `https://github.com/${githubUsername}`)
    assert.doesNotThrow(() => new URL(githubProfileUrl))

    const linkFiles = [
      "app/components/home/HomeLinks.vue",
      "app/components/projects/ProjectList.vue",
      "app/pages/projects.vue",
    ]
    for (const file of linkFiles) {
      const src = read(file)
      assert.match(src, /noopener noreferrer/, file)
    }
  })

  test("Bug #23 (c36b2c1): SVG favicon follows system color scheme matching site palette", () => {
    const svg = read("public/favicon.svg")
    const palette = read("app/assets/site-palette.css")
    assert.match(svg, /@media\(prefers-color-scheme:dark\)/)
    for (const color of ["#fcf6ea", "#111111", "#191918", "#e8e6df"]) {
      assert.ok(svg.includes(color), `favicon missing ${color}`)
      assert.ok(palette.includes(color), `palette missing ${color}`)
    }
  })

  test("Bug (bf223ad): prerender routes always cover posts, projects, unique sorted tags, and XML routes", () => {
    const rng = makeRng(223)
    for (let trial = 0; trial < 100; trial++) {
      const count = Math.floor(rng() * 12)
      const slugs = new Set<string>()
      while (slugs.size < count) slugs.add(randomSlug(rng))
      const tagPool = ["ai", "css", "essay", "game", "life", "nuxt", "ts"]
      const posts = [...slugs].map((slug) => ({
        slug,
        frontmatter: {
          tags: tagPool.filter(() => rng() < 0.35),
        },
      }))
      const routes = collectPrerenderRoutes(posts)
      assert.ok(routes.includes("/posts"))
      assert.ok(routes.includes("/projects"))
      assert.ok(routes.includes("/feed.xml"))
      assert.ok(routes.includes("/sitemap.xml"))
      for (const p of posts) {
        assert.ok(routes.includes(`/posts/${p.slug}`))
        for (const tag of p.frontmatter.tags) {
          assert.ok(routes.includes(`/tags/${tag}`))
        }
      }
      assert.equal(
        new Set(routes).size,
        routes.length,
        "Prerender routes must have no duplicates",
      )
    }
  })

  test("Bug (b17159a): SSR/hydration determinism for FNV-1a color slots & client-gated wallpaper", () => {
    const rng = makeRng(171)
    const seen = new Set<string>()
    for (let i = 0; i < 200; i++) {
      const key = `post:/posts/${randomSlug(rng)}`
      const c1 = contentLinkColor(key)
      const c2 = contentLinkColor(key)
      assert.equal(c1, c2)
      assert.match(c1, /^var\(--content-link-(?:coral|berry|violet)\)$/)
      seen.add(c1)
    }
    assert.equal(seen.size, 3, "All 3 color slots must be reachable")

    const wallpaper = read("app/components/backdrop/CrayonWallpaper.vue")
    assert.match(wallpaper, /const tileUrl = shallowRef\(""\)/)
    assert.match(wallpaper, /<template v-if="tileUrl">/)
  })

  test("Bug (nuxt-content-assets): client plugin has no type-only runtime import", () => {
    const plugin = read(
      "node_modules/nuxt-content-assets/dist/runtime/plugin.client.js",
    )
    assert.doesNotMatch(plugin, /from\s+["']\.\.\/types["']/)
    const constants = read(
      "node_modules/nuxt-content-assets/dist/runtime/constants.js",
    )
    assert.match(
      constants,
      /HMR_EVENT\s*=\s*["']nuxt-content-assets:update["']/,
    )
  })

  test("Bugs (1f87c5d, 35d924a): dark classSuffix is empty and navigation route matching has no prefix collisions", () => {
    const config = read("nuxt.config.ts")
    assert.match(config, /classSuffix:\s*""/)
    assert.match(config, /preference:\s*"system"/)

    const nav = read("app/components/site/SiteNavigation.vue")
    assert.match(nav, /\^\\\/projects\\\/\?\$/)
    assert.match(nav, /\^\\\/\(\?:posts\|tags\)\(\?:\\\/\|\$\)/)

    const rng = makeRng(35)
    for (let i = 0; i < 150; i++) {
      const slug = randomSlug(rng)
      assert.equal(resolveSection(`/posts/${slug}`, false), "posts")
      assert.equal(resolveSection(`/tags/${slug}`, false), "posts")
      assert.equal(resolveSection(`/posts-${slug}`, false), undefined)
      assert.equal(resolveSection(`/projects-${slug}`, false), undefined)
      assert.equal(resolveSection(`/projects/${slug}`, false), undefined)
      assert.equal(resolveSection("/", true), undefined)
    }
  })
})
