<script setup lang="ts">
import { FileText, Mail } from "@lucide/vue"
import githubMarkUrl from "~/assets/icons/github.svg?inline"
import DoodleFocusRing from "~/components/doodle/DoodleFocusRing.vue"
import DoodleStroke from "~/components/doodle/DoodleStroke.vue"
import {
  contactEmailAddress,
  githubProfileUrl,
  githubUsername,
} from "~/utils/profile"

const githubMaskImage = `url("${githubMarkUrl}")`
const burstColors = [
  "var(--doodle-yellow)",
  "var(--doodle-pink)",
  "var(--doodle-blue)",
  "var(--doodle-green)",
  "var(--doodle-orange)",
  "var(--doodle-purple)",
]

const links = [
  {
    label: `GitHub：${githubUsername}`,
    href: githubProfileUrl,
    icon: "github",
    ring: "var(--content-link-coral)",
    openInNewTab: true,
  },
  {
    label: `邮箱：${contactEmailAddress}`,
    href: `mailto:${contactEmailAddress}`,
    icon: "mail",
    ring: "var(--content-link-berry)",
    openInNewTab: false,
  },
  {
    label: "简历（PDF）",
    href: "/resume.pdf",
    icon: "resume",
    ring: "var(--content-link-violet)",
    openInNewTab: true,
  },
] as const

function burstAround(control: Element) {
  if (!window.matchMedia("(prefers-reduced-motion: no-preference)").matches) {
    return
  }
  const ns = "http://www.w3.org/2000/svg"
  const bounds = control.getBoundingClientRect()
  const burst = document.createElementNS(ns, "svg")
  burst.setAttribute("class", "doodle-burst")
  burst.setAttribute("viewBox", "0 0 56 56")
  burst.setAttribute("aria-hidden", "true")
  burst.style.left = `${bounds.left + bounds.width / 2}px`
  burst.style.top = `${bounds.top + bounds.height / 2}px`
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + (i % 3) * 0.13 - 0.13
    const line = document.createElementNS(ns, "line")
    line.setAttribute("x1", String(28 + Math.cos(a) * 14))
    line.setAttribute("y1", String(28 + Math.sin(a) * 14))
    line.setAttribute("x2", String(28 + Math.cos(a) * 27))
    line.setAttribute("y2", String(28 + Math.sin(a) * 27))
    line.style.stroke = burstColors[i % burstColors.length]!
    burst.append(line)
  }
  document.body.append(burst)
  window.setTimeout(() => burst.remove(), 520)
}
</script>

<template>
  <nav aria-label="联系方式与简历">
    <ul class="flex flex-wrap items-center gap-2">
      <li
        v-for="(link, index) in links"
        :key="link.href"
        class="contact-link-item"
        :style="{ '--motion-order': index }"
      >
        <a
          :href="link.href"
          :target="link.openInNewTab ? '_blank' : undefined"
          :rel="link.openInNewTab ? 'noopener noreferrer' : undefined"
          :aria-label="
            link.openInNewTab ? `${link.label}，在新标签页打开` : link.label
          "
          :title="link.label"
          :style="{ '--contact-ring-color': link.ring }"
          class="contact-link wobble-on-hover doodle-focus-host relative flex size-11 items-center justify-center text-(--text-muted) hover:text-(--text-secondary) focus-visible:text-(--text-secondary)"
          @click="burstAround($event.currentTarget as Element)"
        >
          <span
            class="wobble-target grid place-items-center"
            aria-hidden="true"
          >
            <span
              v-if="link.icon === 'github'"
              class="size-5.5 bg-current mask-contain mask-center mask-no-repeat"
              :style="{ maskImage: githubMaskImage }"
            />
            <Mail
              v-else-if="link.icon === 'mail'"
              class="size-6"
              :stroke-width="2"
            />
            <FileText v-else class="size-6" :stroke-width="2" />
          </span>
          <DoodleStroke
            shape="ring"
            class="contact-link-ring inset-0 size-full stroke-[1.6]"
            :style="{ rotate: `${index * 120}deg` }"
          />
          <DoodleFocusRing :pad-x="5" :pad-y="5" />
        </a>
      </li>
    </ul>
  </nav>
</template>

<style scoped>
.contact-link-ring {
  color: var(--contact-ring-color);
}
.contact-link:hover .contact-link-ring {
  --doodle-offset: 0;
}
@media (prefers-reduced-motion: no-preference) {
  .contact-link-item {
    --placed-rotation: 8deg;
    animation: placed 480ms var(--ease-sticker) both;
    animation-delay: calc(var(--motion-order) * 70ms + 720ms);
  }
}
</style>
