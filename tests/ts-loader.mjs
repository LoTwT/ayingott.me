import { existsSync } from "node:fs"
import { registerHooks } from "node:module"
import { resolve } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"

const rootDir = resolve(fileURLToPath(new URL("..", import.meta.url)))
const virtualStubs = new Map([
  ["#imports", "export const useState = () => ({ value: undefined })"],
  ["@nuxt/content/server", "export const queryCollection = () => {}"],
  [
    "h3",
    "export const defineEventHandler = (fn) => fn; export const setHeader = () => {}",
  ],
])

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (virtualStubs.has(specifier)) {
      return { url: `virtual-test:${specifier}`, shortCircuit: true }
    }
    if (specifier.startsWith("~~/")) {
      const target = resolve(rootDir, specifier.slice(3))
      const withTs = existsSync(`${target}.ts`) ? `${target}.ts` : target
      return nextResolve(pathToFileURL(withTs).href, context)
    }
    if (specifier.startsWith("~/")) {
      const target = resolve(rootDir, "app", specifier.slice(2))
      const withTs = existsSync(`${target}.ts`) ? `${target}.ts` : target
      return nextResolve(pathToFileURL(withTs).href, context)
    }
    try {
      return nextResolve(specifier, context)
    } catch (error) {
      if (
        (specifier.startsWith(".") || specifier.startsWith("/")) &&
        context.parentURL
      ) {
        const base = fileURLToPath(new URL(specifier, context.parentURL))
        if (existsSync(`${base}.ts`)) {
          return nextResolve(pathToFileURL(`${base}.ts`).href, context)
        }
      }
      throw error
    }
  },
  load(url, context, nextLoad) {
    if (url.startsWith("virtual-test:")) {
      return {
        format: "module",
        source: virtualStubs.get(url.slice("virtual-test:".length)) ?? "",
        shortCircuit: true,
      }
    }
    return nextLoad(url, context)
  },
})
