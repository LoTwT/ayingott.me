# 全局架构

当前应用的全局结构、模块职责和共享约束记录在这里。产品范围见 [产品要求](specs/requirements.md)，页面布局见 [设计方向](specs/design.md)。

## 技术栈

| 用途           | 选择                                          |
| -------------- | --------------------------------------------- |
| 应用           | Nuxt 4、Vue 3、TypeScript                     |
| 样式           | Tailwind CSS 4，通过 `@tailwindcss/vite` 接入 |
| 主题与字体     | npm 正式发布的 `@ayingott/theme`              |
| 明暗主题       | `@nuxtjs/color-mode`                          |
| 图标           | Lucide，通过 `@lucide/vue` 按需引入           |
| 文章内容       | Nuxt Content v3、nuxt-content-assets          |
| 检查与格式     | Oxlint、Oxfmt、vue-tsc                        |
| 运行时与包管理 | Node 24 LTS、pnpm                             |
| 构建与托管     | SSG、Cloudflare Pages、Wrangler               |

精确依赖以 [package.json](../package.json) 和 [pnpm-lock.yaml](../pnpm-lock.yaml) 为准，运行时版本见 [.node-version](../.node-version)。环境准备见 [开发约定](development.md)。

## 渲染与部署边界

`pnpm build` 与 `pnpm generate` 都执行静态生成。[nuxt.config.ts](../nuxt.config.ts) 显式使用 Nitro 的 `static` 预设，使本地与 Cloudflare Git 构建都输出到 `.output/public`，避免托管环境自动选择其他输出目录。配置中的 `ssr: true` 用于生成 HTML，不代表部署请求时运行的 Nuxt 服务端。`experimental.prerenderErrorPages` 在构建时用 `error.vue` 渲染 `404.html`，Pages 对未匹配路径返回该文件时自带完整内容，不再是等待客户端渲染的空壳；该页不应依赖当前请求路径。见 [Nuxt：200.html 与 404.html](https://nuxt.com/docs/4.x/guide/concepts/rendering#what-are-200html-and-404html)。

预渲染关闭了 `autoSubfolderIndex`，`/posts` 输出为 `posts.html` 而非 `posts/index.html`。Pages 因此以无尾斜杠的地址提供页面，带尾斜杠的请求 308 重定向到无斜杠地址，与规格中的路由一致。

Cloudflare 的构建配置与发布步骤见 [发布说明](release.md)。

## 组件与文件职责

根组件与页面负责组合内容，公共框架和主题偏好各自独立。

| 文件                                                                            | 职责                                                                                                          |
| ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| [app/app.vue](../app/app.vue)                                                   | 组合站点框架与当前路由页面                                                                                    |
| [SiteFrame.vue](../app/components/site/SiteFrame.vue)                           | Header 中的站点导航、背景动效开关与主题按钮、跳到正文入口、背景层、内容栏与页脚组合；默认插槽承载页面         |
| [SiteBackdrop.vue](../app/components/backdrop/SiteBackdrop.vue)                 | 背景层与前景层：蜡笔墙纸位于页面下方，可点击的蛋蛋位于页面上方                                                |
| [BackdropMotionToggle.vue](../app/components/backdrop/BackdropMotionToggle.vue) | 背景动效开关按钮（动态 / 静止状态图标切换与可访问文案）                                                       |
| [CrayonWallpaper.vue](../app/components/backdrop/CrayonWallpaper.vue)           | 铅笔涂鸦墙纸的漂移、跟随指针的蜡笔上色区域及其游走、滑回、静置与手动静止模式                                  |
| [wallpaper-tile.ts](../app/components/backdrop/wallpaper-tile.ts)               | 随机生成墙纸图块：撒点、松弛、发牌与跨边缘补画，输出 SVG data URL                                             |
| [backdrop-shapes.ts](../app/components/backdrop/backdrop-shapes.ts)             | 墙纸用到的十一种手绘图形路径                                                                                  |
| [DoodleBuddy.vue](../app/components/backdrop/DoodleBuddy.vue)                   | 右下角的定格小人“蛋蛋”：探头、眨眼、挥手，点击时跳起并说话                                                    |
| [SiteNavigation.vue](../app/components/site/SiteNavigation.vue)                 | “首页”“文章”“作品”导航与当前栏目判断                                                                          |
| [SiteFooter.vue](../app/components/site/SiteFooter.vue)                         | 页脚文案与呈现，年份读取构建时写入的 `runtimeConfig`                                                          |
| [SiteBackLink.vue](../app/components/site/SiteBackLink.vue)                     | 中性文字/箭头的辅助返回链接；404以可选decorated样式增加珊瑚橙波浪线，文章及其他错误保持默认；整页跳转时不预取 |
| [ThemeSwitcher.vue](../app/components/theme/ThemeSwitcher.vue)                  | 主题偏好选择与持久化                                                                                          |
| [pages/index.vue](../app/pages/index.vue)                                       | 组合首页内容，提供正文焦点入口                                                                                |
| [HomeIntroduction.vue](../app/components/home/HomeIntroduction.vue)             | 组合首屏介绍与图标入口，维护视口高度布局                                                                      |
| [HomeLinks.vue](../app/components/home/HomeLinks.vue)                           | GitHub、邮箱与简历图标入口及交互                                                                              |
| [DoodleStroke.vue](../app/components/doodle/DoodleStroke.vue)                   | 手绘笔划的路径库与 SVG 输出，绘制进度由使用处的 `--doodle-offset` 控制                                        |
| [DoodleFocusRing.vue](../app/components/doodle/DoodleFocusRing.vue)             | 自适应尺寸的手绘键盘聚焦扁圆（下方起笔顺时针、等粗 2px）                                                      |
| [PlacedText.vue](../app/components/doodle/PlacedText.vue)                       | 标题逐字落下，同时为读屏软件保留完整文字                                                                      |
| [doodle-burst.ts](../app/utils/doodle-burst.ts)                                 | 点击图标时在 `<body>` 上迸发的短线                                                                            |
| [useBackdropMotion.ts](../app/composables/useBackdropMotion.ts)                 | 背景墙纸动态/静止偏好的共享状态、本地存储持久化、跨标签同步与系统动效偏好监听                                 |
| [useDrawOnView.ts](../app/composables/useDrawOnView.ts)                         | 正文中的手绘笔划在滚动进入视口时画出                                                                          |
| [utils/profile.ts](../app/utils/profile.ts)                                     | 站点域名、姓名、GitHub 与邮箱地址，供页面与组件共用                                                           |
| [error.vue](../app/error.vue)                                                   | 404 与其他错误的展示、返回首页入口                                                                            |
| [pages/posts/](../app/pages/posts/)、[pages/tags/](../app/pages/tags/)          | 文章列表、文章页与标签页的数据获取、SEO 与布局                                                                |
| [components/posts/](../app/components/posts/)                                   | 文章列表、标签链接、回到顶部、Mermaid 图表与 KaTeX 样式                                                       |
| [components/content/](../app/components/content/)                               | 正文中可用的 MDC 组件，以及覆盖默认渲染的 `ProsePre`、`ProseImg`、`ProseBlockquote`                           |
| [assets/main.css](../app/assets/main.css)                                       | Tailwind、主题字体、主题样式和全局基础规则                                                                    |
| [assets/site-palette.css](../app/assets/site-palette.css)                       | 覆写主题语义色并定义站点手作涂鸦色板（`--doodle-*`）                                                          |
| [assets/font-fallbacks.css](../app/assets/font-fallbacks.css)                   | 度量校准后的本地回退字体栈                                                                                    |
| [assets/article-content.css](../app/assets/article-content.css)                 | 文章正文排版，只由文章页引入                                                                                  |

页面与错误页提供 `<main id="main-content" tabindex="-1">`，对应公共框架的“跳到正文”链接；`<main>` 只作为程序化焦点目标，不显示焦点轮廓。`SiteFrame` 的 Header 使用页面全宽，默认插槽由独立的居中内容栏承载，页脚在同一内容栏中接在页面之后；具体宽度和留白见 [设计方向](specs/design.md)。当前页面和组件范围以 [产品要求](specs/requirements.md) 为准。

`SiteFrame` 对首页、文章、标签、作品与错误页使用同一个 48rem 最大外框和左右内边距，不接收页面宽度变体，不通过路由元信息改变宽度。错误页独立组合相同框架。作品列表只在共享内容栏内部通过容器查询安排图文，尺寸与断点由 [作品页规格](specs/projects.md) 维护。

Header 使用两个网格列为导航与右侧控件组（背景动效开关、主题按钮）保留空间。导航左缘根据框架宽度与页内留白定位，控件组仍贴近视口右侧；空间不足时由控件组纵向收拢、导航容器收紧间距并换行，Header 的自然高度参与正常文档流，不覆盖正文。

首页介绍组件维护首屏的最小视口高度，为 Header 和 Footer 预留空间，联系方式与简历入口由介绍组件组合。页脚使用文档流布局，短页面由公共框架推至视口底部；内容超出视口时使用文档原生滚动。布局与滚动约定见 [设计方向](specs/design.md)。

动效的共享部分集中在 [CSS 入口](../app/assets/main.css)：曲线变量、手绘笔划的基础样式、落下与摆动等关键帧，以及页面切换和主题扩散的 View Transition 规则。[nuxt.config.ts](../nuxt.config.ts) 的 `experimental.viewTransition` 注册 Nuxt 4 的页面过渡插件，`app.viewTransition` 开启全站默认行为，两者均需配置；Header 与 `#main-content` 各自命名，使 Header 不参与过渡。主题切换在 `<html>` 上设置 `data-theme-transition`，扩散期间取消这两个命名，让整页一起显露。各组件只在 scoped 样式中声明自己的位置、颜色与触发条件；子组件内部的 `<path>` 需用 `:deep()` 选中。动效的具体参数与降级行为见 [动效](specs/design.md#动效)。

背景由 `SiteBackdrop` 分成两层：墙纸层在页面内容下方（`z-index: -1`），不接收指针事件；蛋蛋所在的前景层在内容上方，只有蛋蛋本身接收点击。墙纸图块的排布是随机的，只在客户端挂载后生成，避免服务端渲染与客户端水合结果不一致；生成之前不渲染墙纸，否则没有遮罩的图层会显示成实心色块。墙纸的渲染开销按以下方式控制，修改时需保持：

- 漂移用 Web Animations 平移一层比视口宽一个图块、高两个图块的铅笔层，由合成器处理，不触发重绘；不要改回动画 `mask-position`，那会让整屏每帧重绘。
- 蜡笔色只画在跟随上色区域移动的 400px 方框内。方框按漂移进度与自身位置偏移图块遮罩，并把渐变固定在视口坐标上，使彩色涂鸦与铅笔涂鸦重合；每帧只重绘这个方框。上色区域的坐标只写在方框上，不写在墙纸根元素上，否则会牵连铅笔层每帧重新计算样式并重绘。
- 30s 无输入后逐帧循环停止，只剩合成器上的漂移；用户手动切换为背景静止时，暂停漂移并停止空闲逐帧循环，仅在鼠标移动时就地更新上色方框位置。

背景动效偏好通过 `useBackdropMotion()` 管理，默认动态，持久化在 `localStorage`（`ayingott-backdrop-motion`）。与主题按钮相同，[nuxt.config.ts](../nuxt.config.ts) 通过 `bodyOpen` 内联脚本在首帧绘制前写入 `html[data-backdrop-motion]`，图标显隐由 CSS 属性选择器控制，避免刷新闪烁；客户端水合完成后解除禁用。系统开启 `prefers-reduced-motion: reduce` 时强制保持静止并禁用按钮。

## 文章内容管线

文章的内容模型、校验规则与路由由 [文章发布](specs/articles.md) 维护，这里只说明各部分的位置与相互关系。

| 文件                                                                | 职责                                                                                     |
| ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| [content.config.ts](../content.config.ts)                           | posts 集合声明，只写声明，不执行校验                                                     |
| [modules/content-posts.ts](../modules/content-posts.ts)             | 构建期独立校验 `content/`，追加文章、标签与 XML 路由到预渲染列表                         |
| [modules/share-cards/](../modules/share-cards/render-share-card.ts) | 渲染文章、列表与标签的分享卡片；由 `content-posts.ts` 在生产构建时调用，输出到 `/og/` 下 |
| [server/routes/feed.xml.ts](../server/routes/feed.xml.ts)           | 预渲染生成 RSS                                                                           |
| [server/routes/sitemap.xml.ts](../server/routes/sitemap.xml.ts)     | 预渲染生成站点地图                                                                       |
| [nuxt.config.ts](../nuxt.config.ts)                                 | 模块顺序、Content 的 Markdown 插件与高亮、`NITRO_PRESET` 断言                            |

页面只在 `useAsyncData` 中调用 `queryCollection`，预渲染后客户端导航读取各页的 `_payload.json`，不加载 Content 的 WASM SQLite。代码高亮的双主题样式由 Content 底层的 MDC 随正文输出，其中包含 `html.dark` 下读取暗色变量的规则。

样式加载有两处针对文章的配置，均在 [nuxt.config.ts](../nuxt.config.ts)：

- `features.inlineStyles` 不内联 `app/pages/posts/` 与 `app/pages/tags/` 的样式。Nuxt 内联的组件样式排在 `entry.css` 的链接之前，内容字体子集若被内联，会先于主题完整字库声明，`unicode-range` 重叠时浏览器改用完整字库。改为 `<link>` 后排在 `entry.css` 之后。
- `build:manifest` hook 关闭 KaTeX 样式组件的预取，使其样式与字体只在含公式的文章页加载。

## 作品内容与构建

- [data/projects.ts](../app/data/projects.ts) 维护静态类型 `Project` 和按数组顺序展示的正式清单。用途、类别、特点和链接均可省略，不运行 GitHub 请求。
- [ProjectList.vue](../app/components/projects/ProjectList.vue) 负责列表、空状态和动效；[ProjectPreview.vue](../app/components/projects/ProjectPreview.vue) 支持图片、专属 Vue 组件与缺省字标。新增作品只需配置数据与预览，不修改列表结构。
- [useTapedCardMotion.ts](../app/composables/useTapedCardMotion.ts) 为纸卡提供围绕胶带支点的指针跟随；测量固定占位，通过局部 CSS 变量更新姿态，指针离开、系统动效偏好变化与卸载时清理，不触发列表逐帧渲染。
- 用途介绍是按自然词组切分的字符串数组，空格与标点由数据保留，只维护这一份文本。[ProjectDescriptionText.vue](../app/components/projects/ProjectDescriptionText.vue) 统一提供词组间的断点与真正超长词组的内部折行；不在 SSR 和客户端分别自动分词。内容约定见 [作品页规格](specs/projects.md#实施记录)。
- Nicole 通过 `ProjectPreview.vue` 的组件分支加载 [NicolePreview.vue](../app/components/projects/NicolePreview.vue)，展示随站点主题切换的静态手写仙灵卡面，和其他作品共用纸框、胶带与指针动效。画稿与导出方式见 [制作记录](../assets/source/nicole-cover/prompt.txt)，早期动画保存在 [Nicole 留档](../assets/archive/nicole/README.md)，不由页面引用。当前行为见 [作品页规格](specs/projects.md#实施记录)。
- [utils/projects-page.ts](../app/utils/projects-page.ts) 维护作品页标题、描述、路径和分享图地址，供页面 SEO、sitemap 与构建共用。
- [modules/projects-page.ts](../modules/projects-page.ts) 显式加入预渲染路由，并调用已有分享卡片渲染器生成 `/og/projects.png`。构建使用纯文本页面信息，不导入 Vue 预览组件；不改变文章内容管线。

## 样式与主题

[CSS 入口](../app/assets/main.css) 按以下顺序导入：

```css
@import "tailwindcss";
@import "@ayingott/theme/fonts.css";
@import "@ayingott/theme";
@import "./site-palette.css";
@import "./font-fallbacks.css";
```

`@ayingott/theme` 0.7.0 将所有运行时语义变量声明在 `@layer theme` 中。站点通过 [site-palette.css](../app/assets/site-palette.css) 在 `@layer base` 内成对重设 `:root` 与 `.dark` 的语义颜色变量，保留既定的暖米纸/暖炭墨配色，并定义站点自有的手作涂鸦色变量（`--doodle-*` 与 `--paper-shadow`）；同时通过 [font-fallbacks.css](../app/assets/font-fallbacks.css) 声明度量校准后的本地回退字体（`Bricolage Grotesque Fallback`、`Literata Fallback`、`LXGW WenKai Fallback`）以减轻字体切换时的 FOUT/CLS；圆角（`--radius-*`）、间距、阴影（`--shadow-card` / `--shadow-panel`）、动效与阅读排版令牌（含 `--reading-code-font-size`、`scrollbar-thin`）直接沿用主题包 0.7.0。颜色直接使用主题语义变量，如 `--surface-canvas`、`--text-primary`、`--text-secondary`、`--text-muted` 和 `--focus-ring-color`。字体使用 `font-display`、`font-sans`、`font-mono` 等角色，字体文件交给 Vite 构建输出。不手动复制主题或完整字体文件，不引入 `--ayingott-*` 兼容变量。

非导航内容入口的三色笔划由 [content-link-color.ts](../app/utils/content-link-color.ts) 按稳定内容键以 FNV-1a 分配，返回 CSS 色槽变量，SSR 和客户端共用；列表顺序不参与计算。[site-palette.css](../app/assets/site-palette.css) 定义色槽的明暗取值，珊瑚橙复用 `--doodle-orange`。PostList、ProjectList 与作品页收尾的彩色波浪线及首页 HomeLinks 的彩色圆环负责鼠标悬停反馈，始终持有入口配色且不改变文字层级；键盘焦点由 [DoodleFocusRing.vue](../app/components/doodle/DoodleFocusRing.vue) 按元素实际尺寸绘制 `--text-primary` 手绘扁圆（正文跨行内嵌链接由 [article-content.css](../app/assets/article-content.css) 以纯 CSS 跨行暖黄荧光笔底衬与墨色底线承接），与悬停装饰分层解耦；SiteBackLink 的可选 decorated 样式只为 404 增加彩色波浪线，文字与箭头保持中性。线形、色板与状态规则由 [设计方向](specs/design.md#内容入口配色) 维护；导航使用独立的原 `underline` 和状态规则。

生产构建通过 Nuxt 自动加载的 [字体子集模块](../modules/theme-font-subsets.ts)，为主题包中的 LXGW WenKai 400、500 字重生成两组 WOFF2 子集，`unicode-range` 互不重叠（`@font-face` 使用与主题包 0.7.0 一致的 `"LXGW WenKai Opt-In"` 别名）：

- 站点子集：从 `app/` 中的 Vue、TypeScript 和 JSON 源码提取汉字与中文标点，作为全局样式加载。源码中的注释也会被收录，不需要额外维护字表。
- 内容子集：从 `content/posts/*/index.md` 提取，减去站点子集已有的字，只由文章页、列表页与标签页引入。收录范围与预算见 [文章发布](specs/articles.md#字体)。

构建日志会输出每组子集的字数与体积，内容子集超出预算时给出警告。子集仅生成在 Nuxt 构建目录中，由 Vite 输出带内容哈希的资源，不提交字体副本。西文字体、原始字形与字重保持不变。

子集的 `@font-face` 在原字体声明之后加载，通过 `unicode-range` 覆盖已收录字符；其他字符仍使用主题包的完整字库，因此完整字体仍会出现在构建产物中。开发服务沿用原字库，字体加载体积应通过 `pnpm build` 后的静态预览检查。生成时保留字体版权与许可元数据，主题包的完整第三方许可同步输出到 `/font-licenses/THIRD_PARTY_NOTICES.txt`。主题包升级后需确认字体路径、字体家族别名、字重与许可仍适用；分享卡片的 [渲染模块](../modules/share-cards/render-share-card.ts) 也直接引用主题包中的字体文件名。

明暗模式默认跟随系统，系统偏好变化时同步更新；用户手动选择浅色或深色后保存偏好，重新选择“跟随系统”即可恢复自动切换。

主题模块通过 `useColorMode()` 管理跟随系统、浅色和深色偏好。主题按钮的三个图标均预渲染到 HTML，由 `<html>` 上的 `data-theme-preference` 选择显示。配置中的 `bodyOpen` 内联脚本在 color-mode 的 head 脚本之后、页面内容之前运行，复用 `window.__NUXT_COLOR_MODE__.preference` 初始化该属性，不重复读取存储；组件在 `colorMode.unknown` 结束后同步后续偏好变化，避免接管前用服务端默认值覆盖已保存的偏好。按钮在客户端确定状态后启用，无需替换图标占位。保持 `classSuffix: ""`，使深色模式在 `<html>` 上使用 `dark` 类，与主题包和 Tailwind 的 dark variant 一致。

图标使用 Lucide 的官方 Vue 包 `@lucide/vue`，在使用处具名导入所需图标组件，随应用构建输出 SVG。图标颜色继承主题语义颜色；图标按钮提供可访问名称，装饰性 SVG 使用 `aria-hidden="true"`。主题按钮的行为约定见 [设计方向](specs/design.md)。

GitHub 品牌标识使用 [Primer Octicons 的 mark-github](https://github.com/primer/octicons/blob/main/icons/mark-github-16.svg)，源文件与 MIT 许可保留在 [github.svg](../app/assets/icons/github.svg)。当前安装的 Lucide 包不提供该品牌图标，因此单独引入这个 SVG 资源，用 CSS 遮罩继承文字颜色，无需新增图标库依赖。通过 Vite 的 `?inline` 将图标编入页面中的 data URL，避免刷新时等待独立遮罩文件而出现闪烁；传入 CSS `url()` 时为资源地址保留引号。

## 公开资源

静态资源由 `public/` 输出到生成目录。简历文件的保留要求见 [产品要求](specs/requirements.md)。

- [robots.txt](../public/robots.txt)：允许抓取并声明站点地图。Cloudflare 若开启托管的 robots.txt，会在该文件前追加内容信号声明。
- `/sitemap.xml` 由 [sitemap 路由](../server/routes/sitemap.xml.ts) 在构建时生成，包含首页、文章列表、文章页、标签页与作品页；新增其他可索引页面时需在该路由中补充。
- 文章图片由 nuxt-content-assets 从 `content/posts/<slug>/` 复制到 `/posts/<slug>/`，不放入 `public/`。

## 站点标识与分享信息

[nuxt.config.ts](../nuxt.config.ts) 注册全站图标、默认标题与 RSS 的 `alternate` 链接；首页的标题、描述、canonical、Open Graph 与 Twitter Card 元信息集中在 [pages/index.vue](../app/pages/index.vue)，随页面预渲染到 HTML。首页元信息使用正式域名 `https://ayingott.me/`，分享图片使用该域名下的绝对地址。文章页、列表页与标签页的分享卡片元信息由 [share-card-seo-meta.ts](../app/utils/share-card-seo-meta.ts) 统一生成。首页同时输出 schema.org `Person` 的 JSON-LD，姓名、域名、GitHub 与邮箱取自 [profile.ts](../app/utils/profile.ts)。页面级文案仅维护一份，普通描述与分享描述共用同一变量；错误页继续独立设置标题和 `noindex, nofollow`。文章页、列表页与标签页的元信息分别在各自页面中设置，文章页另外输出 `BlogPosting` 结构化数据，要求见 [文章发布](specs/articles.md#seo-与分享)。接口约定见 [Nuxt SEO](https://nuxt.com/docs/4.x/getting-started/seo-meta) 与 [Open Graph](https://ogp.me/)。

作品页也使用 [share-card-seo-meta.ts](../app/utils/share-card-seo-meta.ts) 生成分享元信息，元信息随 `/projects` 预渲染输出。

素材的视觉约定见 [设计方向](specs/design.md#站点标识与分享)。文件职责如下：

| 文件                                                      | 用途                                          |
| --------------------------------------------------------- | --------------------------------------------- |
| [favicon.svg](../public/favicon.svg)                      | 浏览器图标的矢量源文件，含深浅配色            |
| [favicon.png](../public/favicon.png)                      | 96 × 96px 的浅色图标，供 PNG 图标使用场景读取 |
| [apple-touch-icon.png](../public/apple-touch-icon.png)    | 180 × 180px 的手机收藏图标                    |
| [social-card.svg](../app/assets/identity/social-card.svg) | 站点分享卡片的矢量源文件                      |
| [og-image.png](../public/og-image.png)                    | 1200 × 630px 的站点分享图片，首页使用         |

Favicon 使用 Oleo Script 的字形轮廓，站点分享卡片使用 `@ayingott/theme` 中的 Bricolage Grotesque 与 LXGW WenKai 字形轮廓；配色与站点配色覆写层 [site-palette.css](../app/assets/site-palette.css) 保持一致。SVG 和 PNG 均可独立显示，无需额外字体请求。SVG 是素材维护来源，修改后按表中尺寸重新导出 PNG；主题字体或站点配色更新时需同步检查这组静态素材。导出工具临时使用，不新增应用依赖或构建脚本。
