export const siteOrigin = "https://ayingott.me"
export const ownerName = "Lo"
export const githubUsername = "LoTwT"
export const githubProfileUrl = `https://github.com/${githubUsername}`
export const contactEmailAddress = "hi@ayingott.me"

export const projectsPage = {
  title: "作品",
  description: "一些做过的东西，一些正在做的东西。",
  path: "/projects",
  shareImagePath: "/og/projects.png",
} as const

const contentLinkColors = [
  "var(--content-link-coral)",
  "var(--content-link-berry)",
  "var(--content-link-violet)",
] as const

// FNV-1a over the content key keeps the color slot independent of list order and runtime.
export function contentLinkColor(key: string): string {
  let hash = 2166136261
  for (let i = 0; i < key.length; i++) {
    hash = Math.imul(hash ^ key.charCodeAt(i), 16777619) >>> 0
  }
  return contentLinkColors[hash % contentLinkColors.length]!
}
