# Task 40 独立设计审查报告（设定集 Bible + 播放器与边玩边改 Player）

审查基于 `.workflow/evidence/v8-rebuild/40/shots/` 中 27 个实机 Electron 屏幕（跳过 `bible-source*`），覆盖 1280×800、1440×900、1920×1080 亮暗双主题，对照 `DESIGN.md`、`ux-v8-brief.md`、`ux-direction-v7.md` §8/§11、v8 原型截图（`shots-v8/`）及 0.2.0 基线（`baseline-0.2.0/`）。

## 核心结论

- **已达标的基础面**：
  - 播放器常规有背景场景（`player`、`review-play`、`review-play-placeholder`）还原了 0.2.0 舞台外观：底部渐变对话区、角色名细下划线、右下角 16px 半透明白分组图标栏；顶部无半透明顶栏、无全屏遮罩；右侧 `ChatPanel` 实底 392px 圆角 20px 覆盖舞台、不缩舞台、圆角外无遮罩；安装包只读模式（`player-installed`、`player-directory-only`）无任何创作/编辑入口。
  - 设定集 `/bible` 顶层无 `<` 返回箭头；角色 ≤20 条时不出现搜索框；图片「换成我的图 / 重画这张」常态隐藏、悬停/聚焦浮现（`bible-profile` 验证）；无任何版本历史控件；`译名表` 已接入 `DataTable`。
- **必须修复的阻断与主要问题**集中在 6 组共享根因（R1–R6），最紧迫的是：**舞台会话打开后左上角裸文字浮层与黑字撞暗底（R1）**、**无背景舞台在亮色下刷白导致图标消失 + 暗色纸笺图标失对比（R2）**、**设定集 `<1600px` 收起右列压在角色/地点主视觉正上方破坏 1280/1440 一屏层级（R3）**、**`Tile` 可点击按钮缺宽高致全站立绘/表情缩水留灰边（R4）**。

---

## 所有者硬要求逐项核验

### 设定集（Bible）

| 要求 | 结论 | 证据与说明 |
| --- | --- | --- |
| 角色排版比例（立绘/字段/表情均衡，1440 一屏看完，≥1600 展示右列） | **未完全达标（R3, R4）** | 1920×1080 三列成立；但 1280/1440 下 `collapsedAside` 顶在立绘上方挤下主内容，1280 下 `造型与表情` 被底部截断；且可点击 `Tile` 内部图片缩水约 20–30%，立绘盒四周留空过多。 |
| ≤20 条不放常驻搜索框 | **通过** | `packages/ui/src/features/bible/index.tsx:870` 仅 `> 20` 渲染 `ExpandableSearch`，所有截图无搜索框。 |
| 图片操作常态隐藏、悬停/聚焦浮现 | **通过** | `bible-1440-light.png` 静止无按钮；`bible-profile-1440-light.png` 聚焦后右下角浮出上传/重画图标。 |
| 无版本历史 | **通过** | 代码与截图均无版本列表或还原入口。 |
| 画风库来源展示 | **未达标（R5）** | `bible-style-1440-light.png` 中 `参考来源` 显示 `未核对`（而非「自由创作」或「画风库 · 条目名」），且样张错用 120×90 `style` 格而非 240×135 `scene` 格。 |
| 世界与术语译名表 | **基本达标（R7 需补细节）** | `bible/index.tsx:726-762` 已用 `DataTable` 渲染原文/译名/注音/备注与出处；但 `世界观` 在无数据时裸挂 `时间线` / `伏笔` 空标题，且长章名在 88px 标签列折行。 |
| 一级页 `/bible` 无 `<` 返回箭头 | **通过** | 所有 `bible*` 截图页头均无 `<` 返回按钮。 |
| 导航不使用下拉框 | **未达标（R5）** | 左列顶部常驻两个通栏 `<Select>`（`第一卷 v`、`全部章节 v`），违背 `DESIGN.md:35,68` 与 `ux-v8-brief.md:45-49`。 |

### 播放器与边玩边改（Player）

| 要求 | 结论 | 证据与说明 |
| --- | --- | --- |
| 0.2.0 舞台与控制栏还原度 | **有条件通过（R2 阻断）** | 有背景图的常规场景还原度高；但无背景场景在亮色主题下画布变白（`player-later-chapter-1440-light`、`player-next-ready-1440-light`），暗色下 `浅色纸笺` 右下角图标对比度仅 ~1.86:1（`player-installed-1440-dark`）。 |
| 毛玻璃覆盖层 | **基本达标（R6, R7）** | 章节/存档/历史/设置均具 20px 毛玻璃背景；但 `player-saves` / `player-legacy` 第二行被粘性分页白条遮裁；`player-menu` 为无模糊实底卡片。 |
| 章节覆盖层复用 `ChapterNav` | **通过** | `ChaptersScreen.tsx:19` 直接使用 `kit/ChapterNav`，亮暗均清晰。 |
| 右上角仅透明图标（无顶栏、无全屏遮罩、会话抽屉圆角外无遮罩、不缩舞台） | **常态通过，会话态有严重缺陷（R1, R2）** | 常态完全无顶栏无遮罩；`player-chat` 抽屉实底覆盖不缩舞台、圆角外无遮罩。但会话打开后 `PlayActions` 变成左上角无底裸文字列表且「舞台图层」黑字撞暗底；常态悬停时图标会变黑消失（`player-1920-light`）。 |
| 亮暗双主题对话与控件可读性 | **未达标（R1, R2）** | 见 R1（「舞台图层」~1.2:1）、R2（无背景亮色白字白底 ~1.0–1.3:1；暗色纸笺图标 ~1.86:1；悬停黑图标撞暗底）。 |
| 干净的原地刷新提示 | **未达标（R6）** | 播放器存在两套割裂提示：`存档成功` 为 0px 直角白/黑方块（`player-hot-refresh`），`已更新` 短词在 `radius-card`（16px）下呈白色胶囊（`player-hot-adopted-layer`）。 |
| 安装包只读模式干净 | **通过** | `player-installed` 无右上角创作图标与编辑入口；`player-directory-only` 在书库 cleanly 呈现 0/2 已发布目录卡。 |

---

## 共享根因分组（按影响排序）

### R1 · 播放器会话打开后的图层/角色切换条裸浮左上角且黑字撞暗底（严重度：blocking · 工作量：M）

- **影响**：创作者在播放器点「问制作组」后，舞台最左上角凭空出现一列无底色、无边框的裸文字（`× / 当前句 / 编剧 / 导演 / 舞台图层 / 背景 / 立绘`），与右侧 392px 会话面板隔着整块屏幕遥遥相望；更严重的是 `舞台图层` 小标题在亮色模式下呈纯黑 `#14161a` 压在深棕书架上，完全不可读（对比度约 1.2:1）。同时 `QuickBar` 被整栏隐藏，无法在边玩边改时翻句。
- **逐屏发现**：
  - `(player-chat · 1280/1440 · light → 左上角「舞台图层」纯黑文字叠在深色书架上近乎不可见，整列无容器承载 · blocking · v8 原型 player-chat-1440-light.png · 见下修复)`
  - `(player-chat · 1440/1920 · dark → 虽因暗色主题字变浅，但 7 行无底裸文字仍悬浮在书架纹理上，视觉杂乱且远离右侧会话面板 · major · v8 原型 player-chat-1440-light.png · 见下修复)`
- **根因定位**：
  - `packages/ui/src/features/player/PlayActions.tsx:223` 渲染裸 `<span>{t('舞台图层')}</span>`，没有 `.play-action` 类；而 `packages/ui/src/features/player/player.css:142` 只给 `.play-action` 设置了 `color: var(--stage-ink)`，导致 `<span>` 继承 `.play-root` 的 `color: var(--color-on-surface)`（亮色 `#14161a`）。
  - `packages/ui/src/features/player/player.css:146-152` 把 `[data-panel]` 挪到了 `left: var(--space-5); top: var(--space-7)` 且无面板材质。
  - `packages/ui/src/features/player/controls/PlayerControls.tsx:135` 在 `producerOpen` 时直接卸载 `<QuickBar>`。
- **最小改动**：
  1. 在 `packages/ui/src/features/player/PlayActions.tsx:186-236` 与 `player.css:146-152` 中，将会话打开态的焦点/图层切换区改为贴近右侧 `ChatPanel` 左缘（`right: calc(var(--chat-width) + var(--chat-gap) * 2); left: auto; top: var(--space-4)`）的紧凑毛玻璃浮卡（`background: var(--stage-panel); backdrop-filter: blur(12px); border: 1px solid var(--stage-border); border-radius: var(--radius-card); padding: var(--space-2)`），并给分组标签加 `.play-layer-heading`（`color: color-mix(in srgb, var(--stage-ink) 72%, transparent); font-size: var(--text-11); font-weight: 500; padding: var(--space-1) var(--space-2)`）；关闭会话按钮已由 `ChatPanel` 顶栏自带 `×`，无需再在舞台侧重复放一个孤立 `×`。
  2. 在 `packages/ui/src/features/player/controls/PlayerControls.tsx:135` 移除 `!producerOpen` 隐藏，改为在 `controls.css` 为 `.play-root[data-producer-open] .play-quick-bar` 设置 `right: calc(var(--chat-width) + var(--chat-gap) * 2)`，让播放控制栏停留在会话面板左侧（与 `shots-v8/player-chat-1440-light.png` 一致）。

---

### R2 · 舞台画布底色、纸笺暗色图标、右上角悬停态三重对比度失效（严重度：blocking · 工作量：S）

- **影响**：三种真实场景下播放器核心控件几乎消失：
  1. 亮色主题播放无背景图的章节或「下一章已就绪」页时，舞台底色变成纯白 `#ffffff`，白色的右下角 `QuickBar` 与右上角 `PlayActions` 图标彻底融进白底（对比度 ~1.0–1.3:1）。
  2. 暗色主题使用 `浅色纸笺` 对话框时，纸笺保持米白 `#f6f2ea`，但右下角 `QuickBar` 图标切成了暗色次文字 `#b3b2ab`，对比度仅 **1.86:1**（远低于 WCAG AA 3:1）。
  3. 右上角「问制作组 / 去剧本」在悬停时丢掉白色前景、回落成黑色 `--color-primary`（`#16181d`），在深色背景上瞬间隐身；强光背景（顶灯）下 2px 投影偏弱。
- **逐屏发现**：
  - `(player-later-chapter · 1440 · light → 纯白舞台上右上角「问制作组 / 去剧本」白图标近乎消失 · blocking · DESIGN.md:139 StageShell --stage-frame · player.css:5)`
  - `(player-next-ready · 1440 · light → 纯白舞台上右下角 QuickBar 整栏白图标完全不可见，右上角两图标近乎不可见 · blocking · 对照同屏 player-next-ready-1440-dark.png · player.css:5)`
  - `(player-installed · 1440 · dark → 浅色纸笺米白底 #f6f2ea 上右下角 QuickBar 图标呈浅灰 #b3b2ab（1.86:1），分隔线白线不可见 · blocking · WCAG AA ≥3:1 · controls.css:265-267,334)`
  - `(player · 1920 · light → 右上角「问制作组」图标处于暗木背景上时回落深色近乎隐身；review-play · 1440 · light 顶灯处「✓ 确认本章」勾号发虚 · major · 0.2.0 player-light.png / v8 review-play-1440-light.png · player.css:142-145)`
- **最小改动**：
  1. `packages/ui/src/features/player/player.css:5`：将 `.play-root` 的 `background: var(--color-background)` 改为 `background: var(--stage-frame)`（遵循 `StageShell.module.css:5` 与 `DESIGN.md:139`，T3 舞台恒为暗框底色 `#0a0e13`）。
  2. `packages/ui/src/features/player/controls/controls.css:265-267`：将纸笺模式图标色改为与纸笺正文同源的主题无关深墨色，并补充分隔线与悬停色：
     ```css
     .play-player-surface[data-dialogue-style="paper"] ~ .play-quick-bar .play-qbtn {
       color: color-mix(in srgb, var(--stage-ink-shadow) 64%, transparent);
     }
     .play-player-surface[data-dialogue-style="paper"] ~ .play-quick-bar .play-qbtn:hover,
     .play-player-surface[data-dialogue-style="paper"] ~ .play-quick-bar .play-qbtn:focus-visible {
       background: color-mix(in srgb, var(--stage-ink-shadow) 8%, transparent);
       color: color-mix(in srgb, var(--stage-ink-shadow) 92%, transparent);
     }
     .play-player-surface[data-dialogue-style="paper"] ~ .play-quick-bar .play-qsep {
       background: color-mix(in srgb, var(--stage-ink-shadow) 16%, transparent);
     }
     ```
  3. `packages/ui/src/features/player/player.css:142-145`：去掉 `:not(:hover)`，统一保持白色前景并加强暗影，悬停仅叠轻白洗底（零顶栏、零遮罩）：
     ```css
     .play-play-actions .play-action {
       color: color-mix(in srgb, var(--stage-ink) 88%, transparent);
       filter: drop-shadow(0 1px 4px color-mix(in srgb, var(--stage-ink-shadow) 78%, transparent));
     }
     .play-play-actions .play-action:hover:not(:disabled),
     .play-play-actions .play-action:focus-visible {
       background: color-mix(in srgb, var(--stage-ink) 14%, transparent);
       color: var(--stage-ink);
     }
     ```

---

### R3 · 设定集 `<1600px` 收起右列回流到主列最顶部，破坏首屏层级并挤出 1280/1440 一屏范围（严重度：blocking · 工作量：S）

- **影响**：在 1280×800 和 1440×900 下，打开「角色」「地点」「关系」时，映入眼帘的第一块内容竟然是次要附属信息（`新造型候选` + `出现位置` 或 `相关角色`），整块角色主视觉（立绘 + 角色名 + 字段）被迫下沉 ~180px；直接导致 1280×800 下 `造型与表情` 图块被窗口底边腰斩（`bible-1280-light/dark`），1440×900 下参考资料一展开就把表情格推出视口（`bible-references-1440-light`），且 `bible-relations-1440-light` 顶部甚至先看到半截 `小猫 ... 查看出处 ↗` 才看到主角名 `爱丽丝`。
- **逐屏发现**：
  - `(bible · 1280 · light/dark → 顶部先出「新造型候选 / 出现位置」占高 ~170px，下方「造型与表情」两张图块被底边裁半 · blocking · v8 原型 bible-1440-light.png / DESIGN.md:60 · Pane.tsx:127-134, bible/index.tsx:890-898)`
  - `(bible · 1440 · light/dark → 主列首位是「新造型候选」而非「爱丽丝」立绘与姓名，主次颠倒 · major · v8 原型 bible-1440-light.png · bible/index.tsx:893)`
  - `(bible-places · 1440 · light → 「出现位置」两行压在「旧校舍走廊」标题上方，下方变体图块逼近底边被 Toast 遮住 · major · v8 原型 bible-places-1440-light.png · bible/index.tsx:893)`
  - `(bible-relations · 1440 · light → 顶部直接出现无标题的「小猫 爱丽丝循着小猫的叫声寻找它。查看出处 ↗」，挤占角色主头 · major · v8 原型 bible-relations-1440-light.png · bible/index.tsx:893)`
- **最小改动**：
  - 设定集角色/地点收起态的附属信息（候选、相关角色、出现位置）属于次要辅助区，**不应置于角色立绘与姓名之前**。
  - 在 `packages/ui/src/kit/layout/Pane.tsx:34,127-134` 为 `Pane` 增加可选 `collapsedAsidePlacement?: 'top' | 'bottom'`（默认保持 `'top'` 不影响剧本页顶部本场缩略图），在 `packages/ui/src/features/bible/index.tsx:890-895` 传入 `collapsedAsidePlacement="bottom"`，使 `<1600px` 时角色立绘/字段/造型与表情稳居首屏最上方、一屏完整呈现，附属区自然落在主内容下方（并可在角色标题/表情区右侧加一行安静入口跳转或展开候选，对齐 `shots-v8/bible-1440-light.png`）。

---

### R4 · `Tile` 可点击包装按钮 `.hit` 缺显式宽高导致立绘/表情/候选图缩水留灰边，空态与头像亦未贴合（严重度：major · 工作量：S）

- **影响**：设定集所有带 `onClick` 的图片（角色 180×240 主立绘、`造型与表情` 120×120 格、`新造型候选` 120×120 格）在图框内被整体缩小 ~20–30%，四周露出大片死灰/黑底边；而同一张图在不带 `onClick` 的参考图位（`bible-pending-1440-light` 右下角 `脸部光影`）却能正常顶满 120px 高度。此外无图占位文字 `等待` 紧贴图框左上角无居中，左侧角色列表圆形头像设了 `fit="contain"` 导致圆内左右露出灰月牙，无图角色仅显示空白灰圆无首字兜底。
- **逐屏发现**：
  - `(bible / bible-profile · 1280/1440/1920 · light/dark → 180×240 主立绘、120×120 表情与候选格四边均有 16–25px 多余留空；左侧 32px 圆形头像因 fit="contain" 呈竖条夹灰边 · major · v8 原型 bible-1440-light.png & 0.2.0 bible-characters-light.png · Tile.module.css:119-123, bible/index.tsx:460-467)`
  - `(bible-relations · 1440 · light → 无立绘时「等待」贴死在 180×240 灰框左上角 (0,0)；左列「爱丽丝 / 小猫」头像为空白灰圆 · major · 0.2.0 bible-characters-light.png · Tile.module.css:13-20, bible/index.tsx:460-467,599)`
- **根因定位**：
  - `packages/ui/src/kit/media/Tile.module.css:119-123` 中 `.hit` 仅写了 `position: absolute; inset: 0; padding: 0;`，未对 `<button>` 声明 `display: block; width: 100%; height: 100%;`，在 Chromium 中 `<button>` 表单控件尺寸未铺满父盒，压小内部 `<img>`。
  - `Tile.module.css:13-20` `.frame` 为 `display: block`，非图片 `fallback` 直接落左上角。
  - `packages/ui/src/features/bible/index.tsx:461` 头像传入 `fit="contain"`（头像圆形应 `cover` + `object-position: top`，无图传 `fallback={c.name.slice(0, 1)}`）。
- **最小改动**：
  1. `packages/ui/src/kit/media/Tile.module.css:13-20`：`.frame` 改为 `display: flex; align-items: center; justify-content: center; color: var(--color-outline); font-size: var(--text-12);`；第 119-123 行 `.hit` 补全 `display: flex; align-items: center; justify-content: center; width: 100%; height: 100%;`。
  2. `packages/ui/src/features/bible/index.tsx:460-467`：头像移除 `fit="contain"`（用默认 `cover`，并在 `Tile.module.css:41-48` 给 `[data-tile-variant="avatar"] img` 补 `object-position: top`），加 `fallback={c.name.slice(0, 1)}`。

---

### R5 · 设定集导航下拉违禁、画风来源/样张尺寸错误、插图/待确认与参考图表单排版错位（严重度：major · 工作量：M）

- **影响**：设定集除角色外多个标签页与 v8 规格存在明显偏差：左列常驻两个大下拉框违背「导航禁用下拉」硬规则；画风页把自由创作来源错标成审阅状态词 `未核对`，且把样张缩成 120×90 小方格；参考图展开表单把 `造型与表情` 标题挤在多行表单左侧正中；待确认页把 3:4 立绘硬塞 16:9 宽格留出巨幅白边。
- **逐屏发现**：
  - `(bible / bible-places / bible-gallery / bible-style / bible-world / bible-cutoff / bible-pending · 1280/1440/1920 · light/dark → 左列顶部始终堆叠「第一卷 v」「全部章节 v」两个通栏 <Select> 下拉框 · major · DESIGN.md:35,68 / v8 原型 bible-1440-light.png & bible-cutoff-1440-light.png · bible/index.tsx:482-527)`
  - `(bible-style · 1440/1920 · light/dark → 「参考来源」显示「未核对」；样张仅 120×90 极小一格；左列只有「画风 1」一项 · major · DESIGN.md:70 / ux-v8-brief.md:146 / ux-direction-v7.md:136,261 / v8 原型 bible-style-1440-light.png · bible/index.tsx:700-707,719)`
  - `(bible-references · 1440 · light → 展开参考图表单后，「造型与表情」标题垂直居中悬在 3 行表单左侧，表情图块被顶出屏外 · major · bible/index.tsx:368-382,635-638 & Art.tsx:126)`
  - `(bible-pending · 1440 · light → 主列把角色立绘塞进 240×135（16:9）scene 格造成左右巨幅留白；右列「上传参考资料」按钮与 120×120「脸部光影」参考图并排挤在 300px 列内；左列白占 240px 仅写「待确认 · 2」 · major · v8 原型 bible-pending-1440-light.png · bible/index.tsx:369,575-579,839,904-920)`
  - `(bible-gallery · 1280/1440 · light/dark → 左列白占 240px 仅写「插图 · 1」；右列仅三行字无大图预览与原书/剧情来源说明 · minor · v8 原型 bible-gallery-1440-light.png · bible/index.tsx:575-579,904-920)`
- **最小改动**：
  1. **替换左列两个 `<Select>`**：在 `packages/ui/src/features/bible/index.tsx:482-527` 改用 v8 原型 `bible-1440-light.png` / `bible-cutoff-1440-light.png` 的紧凑范围头（一行显示 `截至 · 全部章节` / 卷名 + 右侧筛选图标按钮，点击在左列原位切换为卷/章列表选择，无需任何下拉框）。
  2. **修正画风来源与样张尺寸**：在 `bible/index.tsx:700-707` 将无 `style.source` 时的兜底文案从 `t('未核对')` 改为 `t('自由创作')`，库来源显示条目名（若有）而非裸版本号；第 719 行 `pictures(visual, 'style')` 改为 `pictures(visual, 'scene')`（240×135，符合 `DESIGN.md:70`）。
  3. **拆分参考图上传表单与已传参考图网格**：在 `bible/index.tsx:368-382,634-640` 中，标题行仅放 `<h3>{t('造型与表情')}</h3>` + 收起态的 `上传参考资料` 按钮；展开态表单单独占一行块级区（位于标题行下方）；已上传参考图单独渲染为下方小图网格，避免在 `bible-pending` 的 300px 右列中与按钮横向互挤。
  4. **待确认与插图版面**：`bible/index.tsx:839` 按 `a.kind` 选图格变体（`character` 用 `look` 或 `portrait`，`expression` 用 `expression`，`location/variant/cg/illustration` 用 `scene`），禁止把竖版立绘塞进 16:9 格；`gallery` 页省略无条目的 240px 空左列（将范围筛选放页头或紧凑条），右列补主图缩略与来源/用途行。

---

### R6 · 存读档第二行被粘性分页白条遮裁、旧版存档置顶挤屏、播放器提示两套割裂（严重度：major · 工作量：S）

- **影响**：
  1. 在 1280×800（`player-saves-1280-light`）与 1440×900（`player-saves-1440-light/dark`）的存档/读档浮层中，底部的 `.play-save-pages` 设为 `position: sticky; bottom: 0; background: var(--veil-95)`，直接盖住第二行（存档 4–6）下半截——1280 下三张卡的标题完全被白条吃掉。
  2. 存在旧版本存档时（`player-legacy-1440-light/dark`），`LegacySavePanel` 排在最顶部，把常用快速存档和手动存档顶出首屏，第二行只剩一条缝。
  3. 播放器存在两套不合规范的提示：`play-progress-notice`（`player-hot-refresh` 左上角 `存档成功`）是 0px 直角方框；`Toast`（`player-hot-adopted-layer` 底部 `已更新`）用 `border-radius: var(--radius-card)`（16px）配 ~36px 行高，在 3 字短提示上肉眼等同被禁的 `--radius-full` 胶囊。
- **逐屏发现**：
  - `(player-saves · 1280/1440 · light/dark → 粘性实底分页条遮盖存档 4/5/6 下半部分，1280 下标题被完全裁切 · major · v8 原型 player-saves-1440-light.png · controls.css:689-700)`
  - `(player-legacy · 1440 · light/dark → 「旧版本存档」排在活跃存档上方，手动存档第二行被挤出视口 · major · v8 原型 player-saves-1440-light.png · ProgressPanel.tsx:378-385)`
  - `(player-hot-refresh · 1440 · light/dark → 左上角「存档成功」为无圆角无边框直角方块（另：该截图捕获的是快存提示而非「已更新」） · major · DESIGN.md:17 · controls.css:34-44)`
  - `(player-hot-adopted-layer · 1440 · light/dark → 底部居中「已更新」呈纯白/纯黑胶囊形（16px 圆角配 36px 高），违背禁止文字胶囊观感 · minor · DESIGN.md:19 · Toast.module.css:32)`
- **最小改动**：
  1. `packages/ui/src/features/player/controls/controls.css:689-700`：取消 `.play-save-pages` 的 `position: sticky; background: var(--veil-95)`（或将其挪到 `ScrollArea` 外层底部固定区，与卡片网格不再重叠），并为 `.play-save-grid` 适当收紧上下边距，确保 1440×900 一屏完整放下快速存档 + 6 格 + 分页。
  2. `packages/ui/src/features/player/controls/ProgressPanel.tsx:378-385`：将 `<LegacySavePanel>` 移至手动存档网格与分页之后（第 520 行后），优先展示玩家当前可读写的存档。
  3. `packages/ui/src/features/player/controls/controls.css:34-44`：统一走 `useToast()` 或为 `.play-progress-notice` 补 `border: 1px solid var(--glass-border); border-radius: var(--radius-control); box-shadow: var(--shadow-pop); background: var(--veil-95);`；并将 `packages/ui/src/kit/feedback/Toast.module.css:32` 的单行提示圆角收至 `var(--radius-control)`（10px），消除短词成胶囊的观感。

---

## R7 · 次要打磨项（minor）

1. **(`bible-world` / `bible-cutoff` · 1280/1440/1920 · light/dark)**：`时间线`、`伏笔` 在无数据时仍裸渲染两个空 `<h3>`；`第一章 旧校舍走廊` 等长章名在默认 88px `KvRow` 折成两行。
   - 修复：`packages/ui/src/features/bible/index.tsx:795-806` 仅在 `body.timeline.length > 0` / `body.foreshadowing.length > 0` 时渲染对应标题（或在下方展示 `empty`）；第 781、797、803、344 行章名 `KvRow` 传 `wide`（140px，`--kv-label-w-wide`）。
2. **(`bible-relations` · 1440 · light)**：`造型与表情` 在角色暂无任何立绘/表情资产时裸留空标题。
   - 修复：`packages/ui/src/features/bible/index.tsx:634-640` 在 `visual.length === 0` 时展示静默空态提示或折叠该区。
3. **(`bible-places` · 1440/1920 · light/dark)**：地点主图居中而标题、描述、变体全部左对齐，且左列地点项缺少缩略图与首次出场（对照 `shots-v8/bible-places-1440-light.png`）。
   - 修复：`packages/ui/src/features/bible/Bible.module.css:88-92` 对 `.hero` 或地点 `ZoomImage` 靠左对齐（`width: fit-content; max-width: 100%`，避免 `ZoomImage.module.css:16` 的 `justify-content: center` 在宽列里把主图拉离左轴）；`bible/index.tsx:535-546` 为地点行补充 16:9 `thumb` 缩略图。
4. **(`player-chapters` / `player-saves` / `player-history` / `player-options` / `player-menu` · 1280/1440 · light/dark)**：
   - 四个二级覆盖层左上角已有 `<` 返回，左下角又重复一个 `返回菜单` 按钮，且左上角 `.play-page-close` 使用了硬编码 `border-radius: 50%`。修复：`packages/ui/src/features/player/controls/PlayerControls.tsx:184-197,251-260` 统一为顶栏单一 `‹ 播放`（或 `‹ 返回`），删除底栏重复 `返回菜单`；`controls.css:467` 改用 `border-radius: var(--radius-control)`。
   - `MenuScreen.tsx:67,152` 与 `PlayerControls.tsx:109` 沿用旧文案 `返回游戏` / `在编辑器中打开这里` / `返回作品页`，建议统一为 v8 术语 `返回播放` / `去剧本` / `返回制作台`；`controls.css:366-373` 为系统菜单卡片开启毛玻璃（`backdrop-filter: blur(16px)`）以对齐 `DESIGN.md:45`。
5. **(`player-chat-max` · 1440/1920 · light/dark)**：最大化会话中单图 `ActionCard`（`已写入占位图` / `已写入正式素材`）在 820px 宽列里撑满全宽、图片两侧出现大块空灰边。
   - 修复：`packages/ui/src/kit/chat/ActionCard.module.css:79-87` 对 `.compare[data-single="true"] .imageBox` 补充 `width: fit-content; max-width: 100%;` 并让 `.imageBox img` 用 `width: auto; max-width: 100%;`，贴合 `DESIGN.md:169`「单图模式自适应高度贴合 `--radius-media-tile` 圆角」的要求。
