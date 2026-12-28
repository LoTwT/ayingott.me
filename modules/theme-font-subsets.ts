import { createHash } from "node:crypto"
import {
  copyFile,
  glob,
  mkdir,
  readFile,
  stat,
  writeFile,
} from "node:fs/promises"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { addTemplate, defineNuxtModule, useLogger } from "nuxt/kit"
import subsetFont from "subset-font"

export const chineseCharacterPattern =
  /[\p{Script=Han}\u3000-\u303f\uff01-\uff60\uffe0-\uffe6]/gu
const budgetBytes = 400 * 1024
const cacheDir = join(
  process.cwd(),
  "node_modules/.cache/ayingott/font-subsets",
)

export function formatUnicodeRanges(characters: Iterable<string>) {
  const points = [
    ...new Set([...characters].map((c) => c.codePointAt(0)!)),
  ].toSorted((a, b) => a - b)
  const ranges: string[] = []
  for (let i = 0; i < points.length; i++) {
    const start = points[i]!
    let end = start
    while (points[i + 1] === end + 1) end = points[++i]!
    ranges.push(
      start === end
        ? `U+${start.toString(16)}`
        : `U+${start.toString(16)}-${end.toString(16)}`,
    )
  }
  return ranges.join(",")
}

async function collectChinese(dir: string, pattern: string) {
  const chars = new Set<string>()
  const files: string[] = []
  for await (const file of glob(pattern, { cwd: dir })) files.push(file)
  await Promise.all(
    files.map(async (file) => {
      const src = await readFile(join(dir, file), "utf8")
      for (const ch of src.match(chineseCharacterPattern) ?? []) chars.add(ch)
    }),
  )
  return chars
}

export default defineNuxtModule({
  meta: { name: "theme-font-subsets" },
  setup(_options, nuxt) {
    const logger = useLogger("theme-font-subsets")
    const skip = Boolean(
      nuxt.options.dev || Reflect.get(nuxt.options, "_prepare"),
    )
    const fontDir = join(nuxt.options.buildDir, "theme-font-subsets")
    const themeDir = dirname(
      fileURLToPath(import.meta.resolve("@ayingott/theme/fonts.css")),
    )
    const sourceFonts = new Map<
      number,
      Promise<{ data: Buffer; key: string }>
    >()
    let siteCharsPromise: Promise<Set<string>> | undefined

    const getSiteChars = () =>
      (siteCharsPromise ??= collectChinese(
        nuxt.options.srcDir,
        "**/*.{vue,ts,json}",
      ))

    const getSource = (weight: number) => {
      let p = sourceFonts.get(weight)
      if (!p) {
        const fontPath = join(
          themeDir,
          `fonts/lxgw-wenkai-${weight}-normal.woff2`,
        )
        p = Promise.all([readFile(fontPath), stat(fontPath)]).then(
          ([data, s]) => ({
            data,
            key: `${weight}:${s.size}:${s.mtimeMs}`,
          }),
        )
        sourceFonts.set(weight, p)
      }
      return p
    }

    async function createFaces(
      chars: Iterable<string>,
      name: "site" | "content",
    ) {
      const sorted = [...chars].toSorted()
      if (sorted.length === 0) return ""
      const text = sorted.join("")
      const range = formatUnicodeRanges(sorted)
      await Promise.all([
        mkdir(fontDir, { recursive: true }),
        mkdir(cacheDir, { recursive: true }),
      ])

      const faces = await Promise.all(
        [400, 500].map(async (weight) => {
          const file = `lxgw-wenkai-${weight}-${name}.woff2`
          const { data, key } = await getSource(weight)
          const cachedPath = join(
            cacheDir,
            `${createHash("sha256").update(key).update(text).digest("hex")}.woff2`,
          )
          let subset: Uint8Array | undefined = await readFile(cachedPath).catch(
            () => undefined,
          )
          if (!subset) {
            subset = await subsetFont(data, text, {
              targetFormat: "woff2",
              preserveNameIds: [0, 13, 14],
            })
            await writeFile(cachedPath, subset)
          }
          await writeFile(join(fontDir, file), subset)
          const desc = `LXGW WenKai ${weight} ${name} subset: ${sorted.length} characters, ${(subset.byteLength / 1024).toFixed(1)}KB`
          if (name === "content" && subset.byteLength > budgetBytes) {
            logger.warn(
              `${desc} exceeds the 400KB budget; switch to per-page subsets`,
            )
          } else {
            logger.info(desc)
          }
          return `@font-face {\n  font-family: "LXGW WenKai Opt-In";\n  font-style: normal;\n  font-weight: ${weight};\n  font-display: swap;\n  src: url("${join(fontDir, file)}") format("woff2");\n  unicode-range: ${range};\n}`
        }),
      )
      return faces.join("\n")
    }

    addTemplate({
      filename: "theme-font-content-subsets.css",
      write: true,
      async getContents() {
        if (skip) return ""
        const [site, content] = await Promise.all([
          getSiteChars(),
          collectChinese(
            join(nuxt.options.rootDir, "content/posts"),
            "*/index.md",
          ),
        ])
        return createFaces(
          [...content].filter((c) => !site.has(c)),
          "content",
        )
      },
    })

    if (skip) return

    nuxt.hook("nitro:build:public-assets", async (nitro) => {
      const dir = join(nitro.options.output.publicDir, "font-licenses")
      await mkdir(dir, { recursive: true })
      await copyFile(
        join(themeDir, "../THIRD_PARTY_NOTICES.md"),
        join(dir, "THIRD_PARTY_NOTICES.txt"),
      )
    })

    const sheet = addTemplate({
      filename: "theme-font-subsets.css",
      write: true,
      getContents: async () => createFaces(await getSiteChars(), "site"),
    })
    nuxt.options.css.push(sheet.dst)
  },
})
