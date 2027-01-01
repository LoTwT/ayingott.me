import { queryCollection } from "@nuxt/content/server"
import { defineEventHandler, setHeader } from "h3"
import { ownerName, siteOrigin } from "~~/app/utils/profile"

const weekdayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
const monthNames = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
]

// XML 1.0 §2.2 Char production excludes control chars (except HT/LF/CR), surrogates, and U+FFFE/U+FFFF.
export function escapeXml(text: string) {
  let out = ""
  for (const ch of text) {
    const cp = ch.codePointAt(0)!
    if (
      cp !== 0x9 &&
      cp !== 0xa &&
      cp !== 0xd &&
      (cp < 0x20 ||
        cp === 0xfffe ||
        cp === 0xffff ||
        (cp >= 0xd800 && cp <= 0xdfff))
    ) {
      continue
    }
    if (ch === "&") out += "&amp;"
    else if (ch === "<") out += "&lt;"
    else if (ch === ">") out += "&gt;"
    else if (ch === '"') out += "&quot;"
    else if (ch === "'") out += "&apos;"
    else out += ch
  }
  return out
}

// Compute weekday strictly in UTC with setUTCFullYear (safe for years 0000..0099 and all timezones).
export function formatRfc822Date(date: string) {
  const [year, month, day] = date.split("-").map(Number) as [
    number,
    number,
    number,
  ]
  const utc = new Date(0)
  utc.setUTCFullYear(year, month - 1, day)
  return `${weekdayNames[utc.getUTCDay()]}, ${date.slice(8)} ${monthNames[month - 1]} ${date.slice(0, 4)} 00:00:00 GMT`
}

export default defineEventHandler(async (event) => {
  const posts = await queryCollection(event, "posts")
    .select("path", "title", "description", "date")
    .order("date", "DESC")
    .order("path", "ASC")
    .all()

  const items = posts
    .map((post) => {
      const url = `${siteOrigin}${post.path}`
      return `    <item>
      <title>${escapeXml(post.title)}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      <description>${escapeXml(post.description)}</description>
      <pubDate>${formatRfc822Date(post.date)}</pubDate>
    </item>`
    })
    .join("\n")

  setHeader(event, "content-type", "application/rss+xml; charset=utf-8")
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(`${ownerName} 的文章`)}</title>
    <link>${siteOrigin}/posts</link>
    <description>${escapeXml(`${ownerName} 写的文章。`)}</description>
    <language>zh-CN</language>
    <atom:link href="${siteOrigin}/feed.xml" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>
`
})
