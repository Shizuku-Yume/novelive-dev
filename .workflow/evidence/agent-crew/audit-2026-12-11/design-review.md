## 总结论

**核心判断：新版制作组（Agent Crew）相关界面与 0.2.0 看起来不像同一款产品。**

除了「设置 / 模型配置」（与 0.2.0 完全一致）和「书库」（整体延续 0.2.0）之外，所有新建与重构表面——**制作组对话页、Session Rail、右侧画布、成员/作品/旁制片抽屉、以及重构后的设定集 Hub**——均把 v3 HTML 原型的**高密度 SaaS 线框视觉**直接搬进了产品，而没有把既定信息架构翻译成 Novelive 0.2.0 的**静谧、克制、纸墨编辑感**视觉语言。

**为什么跑过样式表与组件库整合任务，仍然完全不像 0.2.0？**
代码核查揭示了真相：项目里的 `scripts/stylelint-design-guard.mjs` 只守住了**语法红线**（新版 CSS 确实做到了零 `transition: all`、零文本胶囊 `--radius-full`、零呼吸圆点、零裸色值、全用 `--text-*` 与 `<ScrollArea>`），但它在**视觉语法与组件架构上完全失守**：
1. 在 `packages/ui/src/components/` 与 `features/` 下长出了一套**平行组件体系**（仅抽屉就存在 4 套底层实现与 2 套重复的「旁制片抽屉」）；
2. 在视觉构成上**抛弃了 0.2.0 的无框留白、柔和 `--glass-border` + `--shadow-glass`、20–32px 标题阶梯与玻璃按钮语汇**，改用原型的「双层堆叠顶栏 + 14% 硬边框套娃 + 整卡 55% 浊色底 + 11–13px 扁平字号」。

> **基准校准（已比对 `c1ef193a` ↔ `ac-integration` 的 `tokens.css`）**：0.2.0 实装色板已从 `DESIGN.md` 早期的「暖灰纸底」演进为「晴白微冷 `#ffffff` 画布 + `#f4f5f7` 侧栏 + 暗色黑曜石 `#0f0f12`」，本次仅新增了 `--color-warning*` 与 `--role-*` 两组 Token，其余间距/圆角/材质 Token 与 0.2.0 字节一致。以下评审与修正方向均以 **0.2.0 实装 Token 体系 + `DESIGN.md` 结构/排版/材质/克制原则** 为准。

---

## 一、分界面视觉审计结论

### 1. 制作组对话主工作区（`CrewPage` / `CrewTopBar` / `SessionTimeline` / `CrewComposer`）
- **判定**：**严重偏离 0.2.0，不像同一产品**（对比 `new/crew-producer-{light,dark}.png`、`new/crew-painter-light.png`、`new/crew-archivist-light.png`、`new/canvas-visual-finalize-real-light.png` vs `old/production-real-{light,dark}.png`、`old/agent-panel-{light,dark}.png`、`proto/scene-5-light.png`）。
- **具体偏差**：
  1. **双层高密度 Chrome 压迫内容**：`CrewTopBar`（50px）叠 `SessionChainBar`（40–46px）占去近 100px 顶部空间；顶栏单行挤入 8–9 个控件（`会话 1`、`回到制片`、角色徽标、标题、状态标签、进度条、章数、`规则与模型`、`作品设置与导出`、`停止`），直接违背 `DESIGN.md`「一屏一个焦点」「每页只有一个主操作，其余收进更多」。
  2. **卡片材质与硬边框背离 0.2.0**：`CrewCard.module.css:3-15` 用 `box-shadow: 0 0 0 1px var(--hairline-strong)`（14% 硬线）取代 0.2.0 卡片的 `1px solid var(--glass-border)`（8% 柔边）+ `var(--shadow-glass)`（对比 `old/production-real-light.png`）；内边距压扁至 `12px 14px`（`CrewCard.module.css:70`），偏离 `DESIGN.md`「卡片内边距 24px」。
  3. **警告/错误卡整卡染浊，暗色主题崩坏**：`new/crew-producer-light.png` 三张满宽警告/错误卡采用 `color-mix(..., 55%, var(--surface-raised))` 整面染色 + 38% 亮色内框（`CrewCard.module.css:17-34`）；暗色 `new/crew-producer-dark.png` 中直接退化为**浑浊棕褐与暗红砖块**，边缘发刺，彻底破坏 0.2.0 黑曜石（`old/production-real-dark.png`）的通透冷峻感。
  4. **字号阶梯坍塌**：`CrewTopBar` 角色名 `13px`、`CrewCard` 标题 `13px`、正文 `13px`、说明 `12px`——整屏锁死在 `11–13px` 平铺区，违背 `DESIGN.md`「正文 14px、区块标题 18px、卡片标题 20px」。
  5. **时间线噪音、系统黑话与重叠 Bug**：
     - `new/canvas-outline-light.png` 左侧连续竖排 7 个完全相同的 `制` 角色徽标；
     - `new/canvas-visual-finalize-real-light.png` 连续堆叠 4 条 `跨角色状态同步 · 同步更新` 灰条，随后出现两张同名「请确认继续：卷大纲与资料整理」卡，并暴露「按当前工作流步骤表自动推进…由流程调度器自动执行…人工确认门禁」等底层实现术语，违背 `DESIGN.md`「不写说明性小字」与创作者文案原则；
     - `new/crew-archivist-light.png`、`new/crew-painter-light.png` 在中文界面里混用英文 `04:51 AM` / `04:53 AM` 时间格式；
     - **严重布局 Bug**：`new/canvas-visual-finalize-real-light.png` 底部，白色按钮/浮条 `▷ 已继续制作` **直接叠盖在输入框中央**。
  6. **输入框偏离 `DESIGN.md` 规范**：对比 `old/agent-panel-light.png`，`CrewComposer` 丢失了 `DESIGN.md` 规定的「常态 36px 单行 + 右上角放大/收起按钮」，变为一个矮胖 16px 圆角大灰槽，上方还漂浮 `打断重画 | 下一张生效` 与 `⊕ 定位`（`new/crew-painter-light.png`）。
  7. **短主按钮呈粗胶囊错觉**：`CrewCard` 内使用 `Button size="sm"`（高 `28px` + `--radius-control` `10px`），短文案黑底按钮如 `重试`（`new/crew-producer-light.png`）圆角占比近 40%，视觉接近胶囊，脱离 0.2.0 默认 `36px` 高按钮的克制矩形比例。

### 2. 侧边栏与展开的「制作」7 角色列表（`AppShell`）
- **判定**：**中度偏离，拥挤且对比度不达标**（对比 `new/crew-producer-{light,dark}.png` vs `old/production-real-{light,dark}.png`）。
- **具体偏差**：
  1. **三重叠加选中态**：`new/crew-producer-light.png` 中，「制作」母项带 `<SlidingIndicator>` 灰底，子项「制片」再套白底硬描边卡（`AppShell.module.css:309-313`），内部 `RoleBadge`「制」又套 `::after` 外扩描边圈（`RoleBadge.module.css:28-35`），单条选中叠了三层框。
  2. **局促行高与过小热区**：7 角色条目 `min-height: 28px; padding: 2px 8px`（`AppShell.module.css:284-292`），`12px` 角色名与 `11px` 截断状态（`line-height: 1.15`）紧贴，展开按钮仅 `24×24px`，远不如 0.2.0 侧边栏舒展。
  3. **`RoleBadge` 亮色对比度未达 WCAG AA**：实测 11–12px 小字在 14% 浅底上：
     - 画师 `#9a6b35` on `#f1eae3` = **3.89:1**（不达 4.5:1）
     - 导演 `#56764c` on `#e7ece6` = **4.29:1**（不达标）
     - 资料员 `#7b6a4c` on `#edeae6` = **4.37:1**（不达标）
     - 空闲态再叠加 `data-muted="true"`（`opacity: 0.78; filter: saturate(0.35)`，`RoleBadge.module.css:23-26`），`资/审/导/监` 跌至 ~3.0:1，灰蒙浑浊。
  4. **入口重复与状态冲突**：侧边栏当前作品行塞入滑块设置图标（与顶栏「作品设置与导出」重复）；同屏「制作」行标 `待确认`，底部队列卡与顶栏却标 `制作中`，口径冲突。

### 3. 左侧会话栏（`SessionRail`）与链路条（`SessionChainBar`）
- **判定**：**严重偏离，照搬原型线框**（对比 `new/session-rail-chain-{light,dark}.png` vs `proto/writer-rail-chain-light.png`）。
- **具体偏差**：
  1. **表面层次倒置**：侧边栏是 `--surface-sunken`，紧挨右侧的 `SessionRail` 却用纯白 `--surface-canvas` 加通顶硬线；列表里「已完成」的选中项用灰底硬框（`SessionListItem.module.css:17-20`），而「正在制作」的运行项反而无容器，视觉重心颠倒。
  2. **链路条高噪点**：`new/session-rail-chain-{light,dark}.png` 顶部 `SessionChainBar` 折成两行，排满 7 个彩色方格徽标 + `>` 箭头 + 密集小框芯片，在暗色下像调试面包屑，违背 `DESIGN.md`「界面安静、低饱和」。
  3. **单条消息下空旷失衡**：如 `new/session-rail-chain-light.png`、`new/crew-archivist-light.png`，顶部两层重型工具条下方大片纯白空白里只飘着一句文字。

### 4. 右侧画布抽屉（`CrewCanvasDrawer`：分卷目录 / 插图筛选 / 设定集 / 首章视觉定稿）
- **判定**：**严重偏离 0.2.0 视觉工作台，重度套娃与挤压**（对比 `new/canvas-{outline,illustrations,bible,visual-finalize,visual-finalize-real}-{light,dark}.png` vs `old/visual-workbench-real-{light,dark}.png`、`old/visual-workbench-character-real-light.png`）。
- **具体偏差**：
  1. **0px 硬切 inline 栏挤压主对话**：`CrewCanvasDrawer.module.css:24-34` 直接 `border-left: 1px solid var(--hairline)` 硬切，无 `--radius-shell` 前缘，且把 ~390px 窄栏塞进完整 `DossierDetail`。
  2. **四层套娃边框 + 文字挤碎**：`new/canvas-visual-finalize-{light,dark}.png` 与 `new/canvas-bible-light.png` 中出现「抽屉边界 → `DossierDetail` 白色硬框卡 → `assetBlock`/`kvItem` 灰底圆角框 → 候选图卡片 + 底部按钮」四层嵌套，`性格特征` 挤成 6 字一行，缩略图标题大面积截断，角色卡底部被腰斩。对比 `old/visual-workbench-real-light.png` 舒展的大图与清晰字段，落差极大。
  3. **粗黑框选中态刺眼**：`new/canvas-illustrations-light.png` 选中插图用 `2px` 纯黑描边（`IllustrationScreeningGrid.module.css:54-57`），下方堆叠 3–4 枚灰框标签，观感像原型线框。
  4. **操作按钮成排泛滥**：窄区块内横向平铺 `上传替换`、`找画师修改`、`找美术监修`（`new/canvas-visual-finalize-light.png`），下面每张候选再挂 `✓ 设为定稿`，外加顶栏 `编辑画风` 与底栏 `✓ 确认并继续`，毫无主次。

### 5. 设定集 Hub（`BiblePage` + `shared-dossier`）
- **判定**：**从 0.2.0 最精致的页面退化为最嘈杂的页面**（对比 `new/bible-{characters,styles,cgs,outline,sources}-{light,dark}.png` vs `old/bible-characters-{light,dark}.png`）。
- **具体偏差**：
  1. **打破 64px 单行工作台页头硬规，且右缘溢屏**：0.2.0 `old/bible-characters-light.png` 严格遵循 `DESIGN.md`「页头压缩为 64px 高的工作台页头（标题、分区切换与主操作同一行）」。新版 `new/bible-characters-light.png` 强塞第二整行筛选栏，且最右侧 `1 处冲突待处理` **在 1400px 视口下已顶边裁切**。
  2. **推翻 0.2.0 专门消除的「双层框」设计**：`BiblePage.module.css:1783-1790` 原注释明写 *「档案栏内部的条目卡不再重复描边/阴影/底板——工作台已带外框，卡片边框叠面板边框制造双层框」*。但新版接入 `DossierDetail`（`DossierDetail.module.css:1-9`）后不仅重新加回外框白卡，还把 0.2.0 清爽的编辑风 `<dl class="fields">` 拆碎成一个个灰底带框小格（`kvItem` / `proseBox`），叠加冲突对比卡形成**四层套娃边框**；角色名也从 0.2.0 的 `24px` 缩水到 `16px`。
  3. **常驻按钮泛滥，违反行内隐藏规则**：
     - `new/bible-characters-light.png` 标题下折行挤出 3 个按钮（`找资料员`、`找制片统筹`、`编辑档案`）；
     - `new/bible-styles-light.png`、`new/bible-cgs-light.png` 每个素材块常驻 4 个操作按钮；
     - `new/bible-sources-light.png` 每行原文右侧全部常驻 `找资料员改` + `问制片`，**直接违反 `DESIGN.md`「行内操作平时隐藏，悬停或键盘聚焦时才出现（`.hover-row` / `.row-actions`）」**。
  4. **无关冲突条跨页签常驻**：`styles` / `cgs` / `outline` / `sources` 顶部全挂着淡红边框的 `全部冲突 [凛]` 横条。

### 6. 成员规则抽屉 / 作品设置抽屉 / 编辑器与播放器旁制片抽屉
- **判定**：**抽屉规范分裂，编辑器态存在挤压与遮挡 Bug**（对比 `new/member-drawer-*-{light,dark}.png`、`new/work-settings-drawer-{light,dark}.png`、`new/editor-side-producer-light.png`、`new/player-side-producer-{light,dark}.png` vs `old/agent-panel-{light,dark}.png`、`old/editor-light.png`）。
- **具体偏差**：
  1. **overlay 与 inline 混用**：`WorkSettingsDrawer` 与播放器旁制片是 `overlay` 浮层（20px 圆角前缘 + 阴影），符合 `DESIGN.md`；但 `MemberDrawer` 与编辑器旁制片用了 `inline` 直角硬切栏，违背 `DESIGN.md`「打开盖在主区域右侧，不挤压当前页面」，把 `new/editor-side-producer-light.png` 左侧舞台直接裁掉一半。
  2. **严重遮挡 Bug**：`new/editor-side-producer-light.png` 右下角 `✓ 已保存` 浮层 Toast **直接盖在旁制片输入框文字上**。
  3. **暗色表面阶梯倒挂**：`MemberDrawer`（`MemberDrawer.module.css:41-49,129-135`）与 `WorkSettingsDrawer`（`WorkSettingsDrawer.module.css:7-14,138-145`）在 `--surface-overlay`（暗色 `#1f1f24`）里嵌套更暗的 `--surface-sunken`（`#131316`）`.section`，里面再套 `--surface-raised`（`#18181c`）子卡，明度层级完全反转（见 `new/work-settings-drawer-dark.png`）。
  4. **编辑器旧入口残留**：`new/editor-light.png` 页头折成两行塞下 10 个按钮，下方台词区右上角仍残留 0.2.0 的 `问 Agent` 按钮，与顶栏 `制片` / `找编剧改` / `找导演改` 概念冲突。
  5. **播放器亮色旁制片突兀**：`new/player-side-producer-light.png` 纯白面板直接硬贴深色舞台右侧，无半透明遮罩缓冲，且内部仍有大面积染黄卡。

### 7. 既有页面回归检查（书库 / 新建导入 / 设置）
- **设置与模型配置**（`new/settings-*`、`new/settings-models-*`）：与 0.2.0 **完全一致**。
- **书库**（`new/library-{light,dark}.png`）：整体延续 0.2.0，但新增 2 处偏差：① 卡片 2 右下角出现高反差纯黑实心标签 `导入尚未核对`，与页头唯一主 CTA `+ 新建工程` 争抢视线，且同卡把「待确认」说了三遍；② 出现 `已暂停`、`排队中`、`已完成` 等漂移状态词，违背 `DESIGN.md`「全局制作状态固定使用：空闲 / 制作中 / 已停止 / 待确认」（卡片 4 同行同时出现 `已暂停` 与 `已停止`）。
- **新建工程/导入**（`new/import-unconfigured-light.png` vs `old/import-light.png`）：明显退步。0.2.0 紧凑单行 `<Banner>` 被扩成独立大白卡 + **第二个纯黑主 CTA `前往设置 → 模型`**，打破「每页一个主操作」并把文件拖放区挤到下半屏。

---

## 二、跨界面系统性根因（附代码定位）

1. **静态 Linter 管不到的「平行组件库」架构分裂**
   - `scripts/stylelint-design-guard.mjs` 守住了单文件 CSS 语法，却管不住整套组件被另起炉灶：
     - **4 套抽屉实现并存**：既有 `Drawer`（`components/Extended.tsx:408`，`.headline` 标题）与新建 `SideDrawer`（`components/SideDrawer.tsx:30`，16px 标题 + 内联 `padding: '16px 18px'`）同库导出；`features/shared-dossier/SideProducerDrawer.tsx`（`SideProducerDrawer.module.css:1-120`）和 `features/crew/canvases/CrewCanvasDrawer.tsx`（`CrewCanvasDrawer.module.css:1-60`）又各自手写 portal、scrim 与 4 套重复滑入 keyframes。
     - **2 套高度重复的「旁制片抽屉」**：`features/crew/drawers/ProducerSideDrawer.tsx`（供 Editor/Player 用）与 `features/shared-dossier/SideProducerDrawer.tsx`（供 Bible 用）几乎是镜像双份实现。
     - **多处手写控件绕过基础原语**：`SessionRail.module.css:74-99` `.scopeChip` 重复实现 `Chip`；`CrewComposer.module.css:26-51` `.modeGroup/.modeBtn` 重复实现 `Tabs` 分段控件；`CrewTopBar.module.css:22-65` `.railToggle`/`.crumb` 重复实现 `Button`；`CrewCard` 平行于 `Card` 重写卡片壳。
2. **直译原型线框，未翻译为 0.2.0 视觉语汇**
   - 把 `agent-crew-prototype.html` 的双顶栏、彩色链路徽标、窄框套娃与高饱和提示底色原样搬运，大量依赖已有的 off-scale `--space-px-*` 变量（甚至在 `SessionTimeline.module.css`、`DossierDetail.module.css`、`DossierAssetSection.module.css`、`IllustrationScreeningGrid.module.css`、`OutlineEditor.module.css`、`BiblePage.module.css:1645-1646` 散落裸写 `1px 5px` / `2px 6px` / `24px 20px`），丢掉了 0.2.0 的 `24px` 卡片留白、`48px` 区块间距与玻璃按钮手感。
3. **表面材质与嵌套逻辑反转**
   - 0.2.0 靠**减法**（极轻 8% `--glass-border` + `--shadow-glass` + 无框排版 + 细横线）建立安静秩序；新版靠**加法**（14% `--hairline-strong` 硬框 + 每个字段套灰底圆角盒 + 警告错误整卡 55% 染色），在暗色下与黑曜石表面阶梯全面冲突。
4. **字号压缩 + `font-weight: 600` 触发全屏 700 粗体膨胀**
   - `DESIGN.md` 与 `base.css:9` 仅加载中文 400 / 500 / 700 字重并关闭合成粗体。新版 24 个 CSS 文件广泛写了 `font-weight: 600`（如 `SideDrawer.module.css:111`、`CrewCanvasDrawer.module.css:80,143`、`WorkSettingsDrawer.module.css:51,152,239,256`、`DossierDetail.module.css:80`），浏览器按字重匹配规则将其全部进位到 **700**——导致大量 12–13px 的小开关、子标题全都顶着 700 粗黑体，把真正的主标题淹没在同级粗字里。
5. **可验证的 WCAG AA 对比度缺口**
   - 亮色 `--color-outline`（`#6e737f`）叠在 `--surface-sunken`（`#f4f5f7`）上仅 **4.35:1**（< 4.5:1），却被大量用在灰底小框文字上；
   - 亮色 `--color-warning`（`#8a6a2a`）叠在 `--color-warning-container` 上仅 **4.35:1**，未改用已提供的 `--color-on-warning-container`（`#6a501d`，**6.54:1**）；
   - 亮色 `RoleBadge` 画师（3.89:1）、导演（4.29:1）、资料员（4.37:1）均低于 AA 标准，叠加 `data-muted` 后跌至 ~3.0:1。
   - 另：`Card.module.css:42` `ProgressBar` 仍使用 `transition: width`（0.2.0 遗留，被 `CrewCard` 继承），违背 `DESIGN.md` 禁止动画 `width` 原则，建议顺手改为 `transform: scaleX`。

---

## 三、修正后的视觉方向（按影响度排序，严格保留既定 IA）

> **核心方向**：把制作组所有表面从「高密度工单/原型线框」收回 **Novelive 0.2.0 的「静谧纸墨工作室」**——**先做减法**：砍掉套娃边框、合并双顶栏视觉重量、取消整卡染色、收编 4 套抽屉、恢复 0.2.0 的字号阶梯、玻璃按钮与无框编辑版式。

### 优先级 1：重塑制作组对话主工作区（`CrewTopBar` / `SessionChainBar` / `CrewCard` / `CrewComposer`） — 估算：L（1–2d）

1. **顶栏与上下文条瘦身降噪**
   - `CrewTopBar` 高度由 `50px` 提至 `64px`（与 `BiblePage`/`Editor` 页头同高），底边 `1px solid var(--hairline)`，背景 `--surface-canvas`。
   - **左区**：`会话` 按钮改用标准 `Button variant="secondary" size="sm"`（玻璃面板，删手写 `.railToggle`）；`回到制片` 改用 `Button variant="ghost" size="sm"`；当前角色标题升为 `--text-16 / 700`，会话名 `--text-13 / 400 --color-outline`。
   - **右区遵守「一个主操作」**：进度区简化为 `StatusTag` + `80px` 细进度条 + `.tabular-nums` 章数；主操作位只留唯一的 `开始/继续制作`（`variant="primary"`）或运行时的 `停止`（`variant="secondary"`）；`规则与模型` 保持次要玻璃按钮；**将 `作品设置与导出` 收进 `⋯` 更多菜单**（或仅由侧边栏/更多菜单触发，消除双入口）。
   - **次级条 `SessionChainBar` 降格为 40px 透明单行条**：去掉 `--surface-sunken` 整条灰底，仅保留底线 `--hairline`。制片页 4 个画布快捷按钮改用无框 `ghost` 按钮（当前激活画布加 `--accent-wash`）；分角色页链路条**彻底去掉 22px 彩色方格徽标**，改为安静文字步骤 `编剧 › 审稿 › 导演`（当前步 `--color-on-surface` 700 字重，已完成带细线 `Check`），「本章素材」折叠为单个 `Dropdown` 触发器 `本章素材 (4)`。

2. **对话流与 `CrewCard` 回归 0.2.0 纸面卡**
   - **同角色连续消息分组**：同一角色连续输出多张卡时，只在首条显示 `RoleBadge` 与角色名，消除左侧 7 个重复徽标；时间改为中文 24 小时制并弱化为悬停显露。
   - **取消整卡 55% 染色，改用纯净卡面 + 轻语义标识**：
     - `CrewCard` 复用 `Card` 材质：`background: var(--surface-raised); border: 1px solid var(--glass-border); box-shadow: var(--shadow-glass); border-radius: var(--radius-card)`（16px），内边距升为 `var(--space-5)`（24px），卡片间距 `var(--space-4)`（16px）。
     - `kind="confirm"` / `kind="error"` **禁止整面着色与 38% 亮框**。保持 `--surface-raised` 洁净底色，仅以左侧 `3px` 语义色条（`--color-warning` / `--color-error`）+ 顶部图标与 `StatusTag`（严格取 `--color-on-warning-container` / `--color-on-error-container`，≥ 6:1 对比度）区分严重级别——亮暗双主题立刻恢复黑曜石与晴白的质感。
     - **拆除卡内灰框**：`.fieldsGrid` 去掉灰底与圆角框，改用顶部 `1px solid var(--hairline)` + 无框 2 列键值排版；卡片标题升为 `--text-16 / 700`，正文 `--text-14 / 1.7`。
     - **恢复正常主按钮高度**：卡内主操作用默认 `36px` 高 `Button`（不把 `size="sm"` 用在实心黑主按钮上，消除胶囊感），次要操作用 `variant="secondary"`（玻璃面板）或 `ghost`。
   - **折叠系统噪音与黑话**：连续 `跨角色状态同步` 合并为单行静音摘要；确认卡去除「工作流步骤表 / 流程调度器 / 人工确认门禁」等内部实现词。

3. **输入框对齐 `DESIGN.md` 与 `old/agent-panel`**
   - 恢复常态 `36px` 单行自适应至 `168px` + 右上角「放大/收起」`IconButton`；容器改用 `--surface-raised` + `1px solid var(--glass-border)` + `--shadow-glass`，聚焦提亮至 `--white-90` + `--shadow-focus`。
   - 将 `打断重画 | 下一张生效`（改为标准 `Tabs` 样式而非手写 `.modeGroup`）、`⊕ 定位`、贴图按钮收入输入框底行内联排列，不再悬浮在框外。
   - **修复重叠 Bug**：全局 `Toast` 避让底部输入框（`bottom: 88px` 或置顶右上角），并清除错位渲染在输入框内的 `已继续制作` 浮条。

---

### 优先级 2：设定集 Hub 回归 0.2.0「64px 单行页头 + 无框编辑档案」 — 估算：M–L（0.5–1.5d）

1. **恢复 64px 单行工作台页头，根治右缘裁切**
   - 页头严格保持 64px 单行：左 `设定集`（`16px / 700`），中分类分段页签（横滚留白），右 `卷/章范围` + 唯一主操作 `+ 新增条目` + `唤出制片`（紧凑玻璃按钮）+ `⋯`。
   - 将第二行 `全部 / 过期 / 占位 / 待确认 / 冲突` 筛选器移入**左侧索引栏顶部**（紧贴搜索框下方，以紧凑下拉或单行过滤切换呈现），`未核对 / 冲突` 汇总合并为索引栏顶部的安静文字计数，直接释放 48px 高度并解决 1400px 视口右缘溢出。
   - 移除跨页签顶部无差别常驻的 `全部冲突 [凛]` 红框横条。

2. **彻底拆除 `DossierDetail` 四层套娃边框**
   - 在 `BiblePage` 的 `.dossierPane` 内，档案容器必须遵循原 `BiblePage.module.css:1783` 约定：**透明无边框、无圆角、无阴影**，由父容器 `padding: var(--space-6)` 统一留白。
   - 字段回归 0.2.0 `<dl class="fields">`（对比 `old/bible-characters-light.png`）：移除每个属性外的 `.kvItem` / `.proseBox` 灰底圆角框，用「左 `72px` 标签（`--text-12 --color-outline`）+ 右 `14px / 1.75` 正文 + `1px solid --hairline` 细线」排布；角色/画风主标题恢复 `--text-24 / 700`，头像恢复 `56×56 --radius-card`。
   - **收拢常驻按钮**：档案头右侧只留 `编辑`（玻璃按钮）+ `交给制作组 ▾` 下拉（收编 `找资料员 / 找制片统筹 / 找画师修改 / 找美术监修`）；`原文参考` 行内按钮严格套用 `.hover-row` / `.row-actions` 悬停显露。

---

### 优先级 3：收编 4 套抽屉为统一 `<Drawer>`，重做右侧核对画布 — 估算：M（2–3h）

1. **合并抽屉原语与旁制片抽屉**
   - 将 `Extended.tsx:Drawer` 与 `SideDrawer` 合并为唯一导出原语；删除 `features/shared-dossier/SideProducerDrawer.tsx` 重复实现，编辑器 / 播放器 / 设定集统一复用同一份 `ProducerSideDrawer`。
   - `WorkSettingsDrawer`、`MemberDrawer`、以及**编辑器/播放器/设定集里的 `ProducerSideDrawer`** 全部统一为 **`overlay` 浮层抽屉**（右缘滑入、`--radius-shell` 20px 左前缘、`--surface-overlay`、`--shadow-overlay` + `--overlay-scrim` 遮罩），**不挤压主页面与编辑器舞台**（一并消除编辑器舞台裁断和 Toast 重叠）。
   - 修复抽屉内表面阶梯倒挂：`MemberDrawer` / `WorkSettingsDrawer` 去掉「`--surface-overlay` 内套 `--surface-sunken` 灰块再套白卡」的嵌套，改为透明分组 + `1px solid --hairline` 分隔线 + `14px / 700` 分组标题，仅单条可重复列表项（规则/文本标记）保留一层 `--surface-raised` 轻描边卡。

2. **右侧对话核对画布（`CrewCanvasDrawer`）专用化**
   - 改为复用 `Drawer mode="inline"`（删除手写 keyframes），宽度放宽至 `clamp(420px, 42%, 560px)`。
   - 内部采用**无外框核对视图**（禁止再套带边框的 `DossierDetail`），主视觉/候选图单列或 2 列宽幅展示；插图筛选选中态去掉 `2px` 实黑硬框，改用 `1px solid var(--accent-border-35)` + 右上角复用 `base.css:225` `.nl-check-badge`。

---

### 优先级 4：侧边栏、Session Rail、对比度与既有页轻回归收口 — 估算：M（2–3h）

1. **侧边栏 7 角色列表与 `RoleBadge` 修正**
   - 取消三重叠加选中态：删除 `RoleBadge[data-active]::after` 外扩描边圈；展开子项选中仅用单层柔和 `--white-90`（亮）/ `--white-80`（暗）底色，无硬框；母项「制作」展开且子项激活时不再与子项抢底色。
   - 角色行高由 `28px` 提到 `40px`（`padding: 6px 8px; gap: 8px`），空闲角色不展示冗余「空闲」副行，释放呼吸感；移除当前作品行多余设置滑块图标，全应用状态词统一为 `空闲 / 制作中 / 已停止 / 待确认`。
   - 校准亮色 `--role-*` 达到 ≥ 4.8:1（建议：画师 `#7e5320` 5.4:1、导演 `#3f5e36` 5.9:1、资料员 `#635439` 5.7:1），移除 `data-muted` 的 `opacity: 0.78`，空闲徽标直接用 `--color-surface-container-high` + `--color-on-surface-variant`。

2. **Session Rail 材质修正**
   - `SessionRail` 底色改为 `--surface-sunken`（与主对话纯白画布自然分层），选中会话卡抬升为 `--surface-raised` + `--shadow-glass`（`--glass-border`），运行中会话配单条 `2px` 进度条；`.scopeChip` 改复用 `Chip`，`+ 发起专项讨论` 改用标准 `Button variant="secondary"`。

3. **字重、对比度与三处轻回归清理（S < 1h）**
   - 全局梳理 24 个文件中的 `font-weight: 600`：小标签/控件/次级名改 `500`，真正区块/卡片/页标题用 `700`，恢复真实 CJK 字重对比；
   - 亮色下 `--surface-sunken` 内的辅助文字改用 `--color-on-surface-variant`（7.8:1，替代 4.35:1 的 `--color-outline`）；清理散落裸写微像素间距；
   - **书库**：去掉卡片纯黑实心 `导入尚未核对` 胶囊，状态词回归固定四词；
   - **新建工程/导入**：模型未配置提示还原为 0.2.0 紧凑单行 `<Banner>` + 次要玻璃按钮；
   - **编辑器**：删除残留 `问 Agent` 按钮，将「找编剧改 / 找导演改」收进「制片 ▾」恢复单行顶栏。

---

## 补充截图建议

现有 146 张截图已足够支撑上述判断；实施修正后建议补采两组截图（1400×900，亮+暗）验收：
1. **首章视觉定稿画布多候选真实态**（至少 3 张真实立绘候选 + 1 张画风样张），验证 420–560px 画布宽、无套娃核对视图与 `.nl-check-badge` 选中态。
2. **制作组长对话 + 流式思考/贴图态**，验证单行自适应输入框、放大展开按钮、无整卡染色的确认/错误卡在亮暗双主题下的阅读节奏。