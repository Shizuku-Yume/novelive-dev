# Task 17 设计复核：侧边栏 7 角色、会话列表与右侧画布

- 复核对象：`task17/shots/` 共 12 张（6 个界面 × 亮/暗，1400×900），工作树 `ac-17` 未提交改动（`git diff`）。
- 对照：`baseline-0.2.0/`（production-real、agent-panel、import、import-illustrations-real、visual-workbench-real、visual-workbench-character-real、library）、`DESIGN.md`、上一轮 `task14/shots`、`task15/shots`、审计 `audit-2026-12-11/design-review.md`。
- 分级：**blocking** = 让创作者读错状态、看到不该看的内容或无法完成任务；**major** = 明显偏离 0.2.0 / DESIGN.md 或任务验收项，用户一眼能看出；**minor** = 打磨项或口味判断（标注「判断」）。
- 归属：每条注明归属任务。17 = 本任务文件；16/18/19 = 同屏可见但文件归其他任务，列出来是为了不漏，但不算本任务的未结项。
- 像素值是用 PIL 在原图上实测的；对比度按 WCAG 公式计算（取字形最深像素对底色，小字号存在抗锯齿，因此是上限值）。

---

## 本轮已满足的验收项（有截图实证）

| 验收项 | 证据 |
| --- | --- |
| 7 角色行高 40px | `session-rail-chain-light.png` 选中行实测 y=508–548 |
| 单层选中（去掉母项底色、白底硬框和徽章外圈） | 同上；task14 的三层框已消失 |
| 空闲角色不再显示「空闲」副行 | 资料员～美术监修只剩名字 |
| 状态词收敛为 空闲 / 制作中 / 已停止 / 待确认 | `AppShell.tsx` `formatRoleStatus`；「N 人在忙」「需要处理」「已中断」「进行中」已从 locale 删除 |
| 当前作品行重复的设置图标已移除 | 与 `task15/shots/crew-producer-dark.png` 对比 |
| 会话列表底色为 `--surface-sunken` | 亮 (244,245,247) / 暗 (19,19,22) |
| 选中会话抬升为 raised + glass 卡 | 亮 #fff / 暗 (24,24,28) + 描边 |
| 「发起专项讨论」改用标准 `Button` | 截图 |
| 画布改用 `Drawer` inline，宽度为 clamp | 抽屉 x=921–1400，即 479px = 主区 1140 × 42%；左前缘为 `--radius-shell`，带 `--shadow-overlay` 投影 |
| 画布页头去掉说明性副标题；目录/插图页头状态只出现一次 | outline、illustrations 截图 |
| 底部只有一个主操作，删掉底栏说明小字 | 三张画布截图 |
| 插图选中态去掉 2px 黑框，改为 `.nl-check-badge` | `canvas-illustrations-*` |
| `OutlineEditor` 改用 `TextInput`，插图裁切按钮改用 `IconButton` | diff |

---

## 1. `crew-producer-{light,dark}.png`（对照 `production-real-*`）

**画面内容**：制片会话停在「首章试玩验收」确认卡。左侧边栏展开「制作」，「制片」行选中（副行写「待确认」，右侧计数为 1）；顶栏和链路条两层，时间线里有两条「跨角色状态同步」和一张确认卡。

**与上一轮相比**：侧边栏从三层框收成单层白底选中，行距舒展，接近 0.2.0 的侧边栏节奏。task15 → task17 的差异像素框只覆盖侧边栏区域（x 25–247，y 253–825），主区没有变化，这符合本任务范围。

| ID | 级别 | 归属 | 偏差 | 证据 | 修正 |
| --- | --- | --- | --- | --- | --- |
| S1 | minor（判断） | 17 | 角色选中底色用 `--white-90`（亮色实测 #fff），与同一侧边栏一级导航的选中样式不是一套：0.2.0 的「制作」选中实测为 (225,228,234) 灰底加内描边。同时它和底部「待确认」卡等玻璃面板同材质，读起来像按钮而不是「当前位置」 | `AppShell.module.css` `.crewRoleBtn[data-selected]`；`baseline production-real-light.png` 的「制作」行 | `.crewRoleBtn[data-selected="true"] { background: var(--color-surface-container-highest); box-shadow: inset 0 0 0 1px var(--hairline); }`（与 `SlidingIndicator.module.css` `.indicator` 同值），删除暗色 `--white-80` 分支。如果坚持审计原建议的白底，此条可关闭。S |
| S2 | minor | 17 | 同一个「待确认」在侧边栏出现三次：母项「制作」的状态标签、「制片」副行、警示色计数「1」，再加上底部全局卡 | 截图 y≈403 / 444 / 800 | 展开时母项不渲染 `headerStatusTag`，只在收起时显示。角色行在 `pendingConfirmCount > 0` 时只保留计数标签、不写副行（或者反过来保留副行、去掉计数），二选一。S |
| S3 | minor | 17 | 角色行删掉了 `aria-current`，读屏无法得知当前所在角色 | `AppShell.tsx` diff（`aria-current={isSelected ? 'page' : undefined}` 被删） | 恢复 `aria-current="page"`。为避免 `workNav` 的灰色 `SlidingIndicator` 跳到子行，把它的 `activeSelector` 限定为一级项，例如 `'.nl-nav-item[aria-current], .nl-nav-item[data-active="true"]'`。S |
| S4 | minor | 17 / tokens | 活跃的「制」徽标在亮色下约 4.33:1，低于小字所需的 4.5:1（空闲徽标已改为中性灰，实测 6.42:1） | 实测字形 (72,89,128)，底色 (199,204,215) | 按审计建议加深 `--role-producer` 亮色，或把徽标底色调到更浅一级。S |
| X1 | major | 16 | 确认卡仍暴露「工作流步骤表 / 流程调度器 / 门禁」等实现术语，字段区仍是灰底框；顶栏两层，同屏三个黑色主按钮（继续制作、确认并继续，打开画布时再加一个更新确认）；两条「跨角色状态同步」没有合并 | 截图 | 见 task16 清单 |

## 2. `session-rail-chain-{light,dark}.png`（对照 `production-real-*`、`agent-panel-*`、task14 同名图）

**画面内容**：编剧会话，会话列表展开，只有一个「已完成」分组和一张会话卡（标题「第一章 雨夜初遇」、状态「已完成」、预览「同步更新」、副标题「常规流程调度 · 第一卷」）；右侧是链路条和编剧时间线。

**与上一轮相比**：列表底色从白改为 sunken，选中项从灰底硬框改为白色抬升卡，层级方向已经纠正。暗色下也能读出 canvas (15) < sunken (19) < raised (24) 的明度阶梯。

| ID | 级别 | 归属 | 偏差 | 证据 | 修正 |
| --- | --- | --- | --- | --- | --- |
| **R1** | **major** | 17 | **选中会话玻璃卡水平错位 8px**。卡片左缘贴住列表左边线，右缘比按钮和条目右缘缩进 8px，标题左侧留白 18px、状态标签离卡右缘只剩 2px，看起来像布局坏了 | 实测：卡片 x=260–518；上方按钮 271–524；task14 中条目本体为 268–526。根因：`SessionRail.tsx:180` 用了 `axis="y"`，`SlidingIndicator.tsx` 末尾只在 `moveX` 为真时平移 x，否则 x 固定为 0；而 `.listInner` 有 `padding: … var(--space-2)`（`SessionRail.module.css:93`），条目实际从 x=8 开始 | 把 `SessionRail.tsx:180` 改成 `axis="both"`（列表单列，x 恒为 8，不会产生横向动画）。或者把 `.listInner` 的水平内边距移到外层。S |
| R2 | minor | 17 | 分组标题「已完成」与卡内状态标签「已完成」重复。分组标题近黑色（16.6:1）、500 字重，与会话标题争视觉重量 | 截图 y≈195 / 223 | 按状态分组时，卡内不再显示与组名相同的状态标签（只保留运行中的进度条或待确认）；`.groupHeader` 文字改为 `--color-on-surface-variant` / `--text-12`。S |
| R3 | minor | 17 | 列表头「编 编剧会话」与顶栏「编 编剧」重复角色徽标；列表头底线（y≈132）与链路条底线（y≈226）错层，与链路条的 sunken 灰底拼成 L 形色块 | 截图 | 列表头只写「会话」加关闭按钮，去掉 `RoleBadge`。task16 把链路条降为 40px 透明单行后，列表头高度对齐到同一条底线。S |
| R4 | minor | 16/20 | 会话副标题和链路条中出现「常规流程调度」这类内部实现词 | `formatSessionSubtitle`（crew-helpers） | 改成创作者能理解的说法（终稿交给 writer）。S |
| X2 | **blocking** | 16/21 | 时间线把发给模型的提示词原文当消息展示（「### 已揭示设定集摘要」「#### 术语表」「请直接输出纯文本.nvs 剧本（不要包裹在 JSON 或 Markdown 代码块中）」），并输出原始 NVS 片段「scene 雨夜走廊 source p0001-p0002 … #0001 alice:」。0.2.0 从不向创作者暴露这些内容 | 截图 y 230–780 | task16 的「流程派发卡只显示摘要，不显示发给模型的原文与工具名」 |
| X3 | major | 16 | 链路条仍是 sunken 灰底，有两行彩色方格徽标和素材芯片 | 截图 y 90–226 | 见 task16 |

## 3. `canvas-outline-{light,dark}.png`（对照 `import-*`；0.2.0 的目录嵌在导入向导里）

**画面内容**：目录画布已确认。页头为图标底座、「分卷与章节大纲」、「已确认」和关闭按钮；下面依次是灰底说明条「共 2 章，请核对章节顺序与范围。」、白底带框表格（第 1 章 / 第 2 章，每行一个 `TextInput` 和一个状态标签）、「核对与改编备注（可选）」文本域；底栏右侧是主按钮「更新确认」。

| ID | 级别 | 归属 | 偏差 | 证据 | 修正 |
| --- | --- | --- | --- | --- | --- |
| **O1** | **major** | 17 | **画布里仍然套框**：抽屉 → 灰底带框说明条 → 白底带框表格卡 → 每行灰底带框输入框，共三层，与验收项「画布里不再套带框的详情卡」和审计一.4 相反。暗色下层级倒挂：抽屉 overlay (31,31,36) 里的说明条是 sunken (19,19,22)、表格卡是 raised (24,24,28)，内层比外层更暗。说明条那句话也属于 DESIGN.md:47 禁止的说明性小字 | `OutlineEditor.module.css:7-17`（`.summaryBar`）、`:30-35`（`.tableWrap`）、`:51-53`（`.volRow`） | `.summaryBar` 去掉 `padding / border-radius / background / border`，只显示安静计数「共 2 章」（`--text-12` / `--color-on-surface-variant`），后半句说明删除（canvas summary 不再拼接指令句）。`.tableWrap { border: 0; border-radius: 0; background: transparent; }`，行与行之间只保留现有的 `border-bottom: 1px solid var(--hairline)`。`.volRow td` 改为透明底，700 字重，加上方细线。S |
| **O2** | **major** | 17 | **状态矛盾且用错词**：页头写「已确认」，第 2 章行却写「待确认」，创作者无法判断这个画布到底确认了没有。DESIGN.md:89 规定章节状态只用 已发布 / 制作中 / 等待，这里每行用的是 已确认 / 待确认 | 截图 x≈1348，y 234 / 294 | 目录画布的行不再显示状态列（`showStatus={false}` 同时作用到行）。如需标记改动，只在被编辑过的行显示「已改」。S |
| O3 | minor（判断） | 17 | 已确认的目录里每个标题都是常驻灰底输入框，读起来像一张待填表单，不像核对清单；0.2.0 的导入向导只在需要填写的字段用输入框 | 截图 | 标题默认渲染为文本，行内操作「改标题」按 `.hover-row` / `.row-actions` 在悬停或聚焦时出现，点击后原位换成 `TextInput`。M |
| O4 | minor | 17 | 改动行仍是整行 55% 警示色染色（审计禁止的整面染色写法），本轮没有截到 | `OutlineEditor.module.css:55-61` | 改为行首 3px `--color-warning` 竖条，或在行尾加 `StatusTag tone="warning"`「已改」。S |

## 4. `canvas-illustrations-{light,dark}.png`（对照 `import-illustrations-real-*`、task14 同名图）

**画面内容**：插图筛选已确认。页头只出现一次「已确认」；「已选 2 / 2 张用于改编参考」右侧是「全选」「清空」；两列 4:3 缩略图，右上角是勾选徽标，图下是复选框和标题；下面是「插图使用说明（可选）」，底栏主按钮为「更新确认」。

**与上一轮相比**：2px 黑框和外层灰框已去掉，宽幅两列成立，页头状态不再重复，变化方向正确。

| ID | 级别 | 归属 | 偏差 | 证据 | 修正 |
| --- | --- | --- | --- | --- | --- |
| **I1** | **major** | 17 | **最大的点击目标不做选择**：点缩略图只打开预览，裁切按钮也打开同一个预览，要选或不选只能点图下 16px 的复选框。勾选徽标和复选框重复表达同一个状态，每张图上下各一个实心标记（亮色为黑，暗色为白），两张图共 4 个，又回到了这次要去掉的「重标记」观感 | `IllustrationScreeningGrid.tsx:218-247`（`thumbBtn` 与 `cropBtn` 都调用 `openInspect`） | 缩略图 `Button` 改为切换选择：`aria-pressed={isSelected}`，`onClick` 调用 toggle。裁切 `IconButton` 保持悬停 / 聚焦时出现，负责打开预览和裁切。删除图下可见的复选框，标题改为纯文本，选中态只由柔边和 `.nl-check-badge` 表达。M |
| I2 | minor | 17 | 选中柔边 `--accent-border-35` 在亮色下接近普通细线。本轮两张都处于选中状态，无法判断选中与未选中能否区分 | `IllustrationScreeningGrid.module.css` `.cardSelected .thumbWrap` | 先补截图（见文末缺失证据）。如果仍区分不出，再给选中项加 `box-shadow: 0 0 0 1px var(--accent-border-35)`。S |
| I3 | minor | 17 | 已经全选时「全选」仍可点击 | 截图 | 合并成一个开关：全选时显示「清空」，否则显示「全选」。S |

## 5. `canvas-visual-finalize-{light,dark}.png`（对照 `visual-workbench-real-*`、`visual-workbench-character-real-*`、task14 同名图）

**画面内容**：首章视觉定稿。页头为「首章视觉与画风定稿 / 已确认」，下面依次是 18px 区块标题「画风基准与样张定稿」、条目头「画风与视觉基准 / 已确认 / 本作品 / 编辑画风」、两个灰底字段（画风描述与锚点、叙事与镜头基调）、「主视觉与样张候选」、操作行「场景 / 已定稿 / v2 / 上传替换 / 找画师修改 / 找美术监修」、单列大主视觉（带实色硬框和「已选」角标）。主视觉被底栏截断，角色定稿区不在首屏。

**与上一轮相比**：外层白色详情卡已去掉，主视觉改为单列宽幅，比 task14 窄缩略图明显好，接近 0.2.0 视觉工作台的舒展度。

| ID | 级别 | 归属 | 偏差 | 证据 | 修正 |
| --- | --- | --- | --- | --- | --- |
| **V1** | **major** | 17（条目头由 18 配合） | **标题叠三层、状态出现四次**：「首章视觉与画风定稿」→「画风基准与样张定稿」→「画风与视觉基准」，三个几乎同义的标题；「已确认」（页头）、「已确认」（条目）、「已定稿」、「已选」四处说同一件事，违反验收项「状态只出现一次」。条目头还重复了页头的调色板图标，并带一个「本作品」范围标签 | 截图 y 120 / 169 / 214 / 439 / 474；`CrewCanvasDrawer.module.css` `.sectionLabel` 被改成 `--text-18` / 700 | 只有一个分区时不渲染 `.sectionLabel`，多个分区时用 `--text-13` / 500 / `--color-on-surface-variant` 作分组小标题。条目头在画布中隐藏状态标签、「本作品」和图标（由 18 给 `StyleDossierDetail` / `CharacterDossierDetail` 加 `showStatus` / `compact` 之类的 prop，17 传 false）。主视觉去掉「已选」，「已定稿」只保留一处。S–M |
| **V2** | **major** | 18（17 画布可见） | **主视觉的选中态仍是 2px 实色硬框加「已选」文字角标**（亮色黑框、暗色白框），与插图筛选的柔边加勾选徽标是两套选中语汇。同一个画布族里出现了本任务要消除的写法 | `DossierAssetSection.module.css:91-94`（`.thumbAdopted { box-shadow: 0 0 0 2px var(--color-primary) }`），`DossierAssetSection.tsx:258,360`（`已选`） | `.thumbAdopted { border-color: var(--accent-border-35); box-shadow: none; }`，「已选」文字标签换成 `<span className="nl-check-badge"><Check size={13} strokeWidth={1.8}/></span>`。S |
| **V3** | **major** | 17 + 18 | **操作成排，主次不分**：同屏可见「编辑画风」「上传替换」两个玻璃按钮，「找画师修改」「找美术监修」两个 ghost 按钮，再加底栏「更新确认」，共 5 个常驻操作。违反 DESIGN.md:46/48（一个主操作；行内操作在悬停时出现），这也是审计一.4.4 的原问题 | 截图 y 214 / 439 | 每个素材行只留一个 ghost「调整 ▾」`Dropdown`（上传替换 / 找画师修改 / 找美术监修），在行悬停或聚焦时出现；「编辑画风」改为悬停时出现的铅笔 `IconButton`。需要 18 在 `DossierAssetSection` 上提供收拢变体，17 在画布里使用。M |
| **V4** | **major** | 18（17 画布可见） | **字段值放在灰底圆角盒里**，看起来像可编辑的输入框，实际只读（要点「编辑画风」才能改），与 0.2.0 的无框 `<dl>` 字段排版不同。暗色下盒子 sunken (19,19,22) 比抽屉 overlay (31,31,36) 更暗，层级倒挂 | `DossierDetail.module.css:113-122`（`.proseBox`）、`:131-139`（`.kvItem`） | 画布和设定集共用无框字段排版：标签用 `--text-12` / `--color-on-surface-variant`，值用 `--text-14` / 1.75 纯文本，字段之间用 `1px solid var(--hairline)` 分隔，无底色。M |
| V5 | minor | 17 | 主视觉竖向占满首屏并被底栏截断；索引注明「画风 + 角色候选已定稿」，但角色定稿区没有出现在截图里 | 截图 y 460–840 | 场景主视觉 `aspect-ratio: 16 / 9; object-fit: cover;`（438px 宽时约 246px 高），角色候选按 3:4 排两列，让首屏同时看到画风、主视觉和第一排角色。S |

## 6. `library-{light,dark}.png`（对照 `baseline library-*`）

**画面内容**：书库，「我的工程」下有一张制作中的作品卡；侧边栏为「最近打开」模式，「制作」收起，带「待确认 ›」。

**与上一轮相比**：差异只在侧边栏（设置图标移除、「制作」行改为 `Link` + `IconButton`），书库主区与 task15 字节一致。侧边栏改动与 0.2.0 节奏一致，暗色作品切换器的圆形按钮在 0.2.0 暗色中就已存在，不算回归。

| ID | 级别 | 归属 | 偏差 | 证据 | 修正 |
| --- | --- | --- | --- | --- | --- |
| X4 | major | 19 | 作品卡上「待确认」说了两遍（标签，加红色「已发布 1/2 章 · 待确认」）；待确认用了错误红色和警示图标，语义上应是 warning 而不是 error | 截图 y≈386 | 见 task19 |

---

## 跨截图问题

| ID | 级别 | 归属 | 偏差 | 证据 | 修正 |
| --- | --- | --- | --- | --- | --- |
| **C1** | **major** | 17 | **已确认、无改动的画布底栏仍是常亮的主按钮「更新确认」**，点击会原样重新提交。打开画布时同屏出现三个黑色主按钮（顶栏继续制作、时间线确认并继续、画布更新确认），而价值最低的就是这一个。违反 DESIGN.md:46 | `CrewCanvasDrawer.tsx:381-391`（`variant="primary"`，`disabled={confirming}`，没有判断是否有改动） | 加 `isDirty`（目录行有改动 / 插图选择或说明与快照不同 / 备注非空）。`isConfirmed && !isDirty` 时不渲染底栏按钮（或用 `variant="secondary"` 且禁用）；有改动时才显示 primary「更新确认」；未确认时显示 primary「确认并继续」。S–M |
| **C2** | **major** | 17（依赖 18） | **画布靠 `:global([data-testid=…])` 和 `> div + div:has(> div > button, …)` 结构选择器改写 `DossierDetail` / `DossierAssetSection` 的内部样式**：样式绑在测试 ID 和 DOM 层级上，18 一改结构就会悄悄失效；也违反硬约定 2「优先复用组件」，等于在调用方再长出一个变体 | `CrewCanvasDrawer.module.css:13-37` | 由 18 在 `DossierDetail` / `DossierAssetSection` 上提供显式的 `variant="plain"`（无外框、两列候选）prop，17 改为传 prop，删掉这三段 `:global` 覆盖。M |
| C3 | minor | 17 | 页头图标底座是 30px sunken 灰盒加细线，暗色下比抽屉底更暗；视觉定稿条目里又重复一个同样的图标盒 | `CrewCanvasDrawer.module.css:1-11` | 删除 `iconBadge`，只保留标题；或改为不加底座的 18px lucide 图标（`--color-on-surface-variant`）。S |
| C4 | minor（文档） | Main | DESIGN.md:28-29 与 docs/ux.md:16 仍写作品分区有「概览」和「Novelive Agent」按钮；规格 agent-crew.md:22 已改为「游玩 / 编辑 / 设定集 / 制作」。规格 :48 仍写「侧边栏当前作品标题旁」有作品设置入口，与本任务删除该图标相冲突 | 文档 | 交给负责文档的任务同步 DESIGN.md / ux.md / spec。S |

---

## 缺失证据（判断需要但本轮没有截到；1400×900，亮暗各一张）

1. **会话列表的运行中会话**：验证 2px 细进度条（`progressHeight={2}`、不定态）以及选中卡与进度条叠放的效果。
2. **会话列表「发起专项讨论」展开态**：验证范围标签改用 `Chip`，以及表单 raised 卡在 sunken 列表上的层级。
3. **R1 修复后同一画面重拍**：确认选中卡 x=268–526。
4. **插图筛选的混合选择态**（一张选中、一张未选），外加悬停一张（出现裁切 `IconButton`）和键盘聚焦一张（`--shadow-focus`）：验证 I2 的柔边能否区分选中与未选中。
5. **目录画布的未确认态和有改动态**：验证 O2 修复和 O4 的改动行。
6. **视觉定稿画布滚动到角色定稿区**，至少 3 张角色候选：验证两列候选、选中语汇与 V2 一致。
7. **`作品设定集核对` 画布（canvas-bible）**：本轮完全没有截图，而审计一.4 里四层套娃最严重的正是这个画布；`tests/e2e-parity/surfaces.spec.ts` 目前没有这个用例。
8. **侧边栏角色行的「制作中」（带 detail 副行）和「已停止」**，以及在制作页上收起「制作」时母项的选中态。
9. **窄窗口（1100×800）打开画布**：clamp 落到 420px 时，主对话列的宽度和确认卡的折行。

---

## 未结 blocking / major 清单

### 本任务（17）负责

| ID | 级别 | 一句话 |
| --- | --- | --- |
| R1 | major | 选中会话玻璃卡水平错位 8px（`SessionRail.tsx:180` `axis="y"` 导致 x 固定为 0） |
| O1 | major | 目录画布三层套框（说明条、表格卡、输入框），暗色层级倒挂，并含说明性小字 |
| O2 | major | 目录页头「已确认」与行内「待确认」矛盾，章节状态词不符合 DESIGN.md |
| I1 | major | 插图缩略图点击不选择，复选框和勾选徽标双重标记，预览入口重复 |
| V1 | major | 视觉定稿三层同义标题，状态出现四次（条目头需要 18 提供 prop） |
| V3 | major | 视觉定稿 5 个常驻操作，主次不分（需要 18 提供收拢变体） |
| C1 | major | 已确认且无改动的画布底栏仍是常亮主按钮，同屏三个主按钮 |
| C2 | major | 画布用 `:global` 测试 ID 和结构选择器改写 18 的组件内部样式 |

### 同屏可见、归属其他任务

| ID | 级别 | 归属 | 一句话 |
| --- | --- | --- | --- |
| X2 | blocking | 16/21 | 编剧时间线展示提示词原文和原始 NVS 片段 |
| V2 | major | 18 | 主视觉选中态仍是 2px 实色硬框加「已选」文字标签 |
| V4 | major | 18 | 字段值放在灰底盒里，像输入框，暗色层级倒挂 |
| X1 | major | 16 | 确认卡实现术语、灰底字段框、双层顶栏、多个主按钮 |
| X3 | major | 16 | 链路条灰底，两行彩色徽标和芯片 |
| X4 | major | 19 | 书库卡「待确认」重复两次且用了红色 error 语义 |

---
---

# 第二轮复核（2026-12-11 21:49 重拍）

- 复核对象：`task17/shots/` 共 24 张，在第一轮基础上新增 session-rail-topic-form、session-rail-running、canvas-illustrations-mixed、canvas-visual-finalize-characters、canvas-bible（各有亮/暗）；工作树 `ac-17` 当前 diff。
- 第一轮保留在上方作为历史，本节为第二轮结论。分级和归属规则与第一轮相同；像素值为 PIL 实测。
- `library-*` 与 `crew-producer-light` 和第一轮字节大小一致（88083 / 106642 / 173044），主区没有变化。

## A. 第一轮条目状态

| ID | 第一轮级别 | 状态 | 依据 |
| --- | --- | --- | --- |
| S1 | minor（判断） | 未结 minor（可接受） | 角色选中仍是白底，与一级导航灰底指示器不是同一套；作为口味项保留 |
| S2 | minor | 未结 minor | `crew-producer-light` 中，「制作」母项「待确认」、「制片」副行「待确认」、计数「1」仍同时出现 |
| S3 | minor | **已修** | `AppShell.tsx:513` 恢复 `aria-current`，`:195-197` 把 workNav 指示器限定在 `.nl-nav-item` |
| S4 | minor | **已修** | 「制」活跃徽标对比度：亮 5.67:1、暗 5.11:1；「画」活跃徽标：亮 5.44:1、暗 5.93:1 |
| R1 | major | **已修** | 选中卡 x=268–526（亮暗一致），与「发起专项讨论」按钮 271–524 对齐 |
| R2 | minor | 未结 minor | 分组「已完成」与卡内「已完成」标签仍然重复 |
| R3 | minor | 未结 minor | 列表头仍带「编」徽标，与顶栏重复 |
| R4 | minor | 属 16/20 | 「常规流程调度」仍出现在副标题和链路条中 |
| X1 / X3 | major | 属 16 | 未变 |
| X2 | blocking | 属 16/21，仍未结 | `session-rail-chain` / `topic-form` 时间线仍显示提示词原文和 NVS 片段 |
| O1 | major | **已修** | 说明条只剩「共 2 章」（`--text-12` 变体色），去掉了表格卡，行间只留细线（`OutlineEditor.module.css:7-34`） |
| O2 | major | **已修** | 行内状态列已删，页头「已确认」只出现一次 |
| O3 | minor（判断） | 未结 minor | 标题仍是常驻带框 `TextInput` |
| O4 | minor | **已修** | 改为 `.changed` 标签，不再整行染色 |
| I1 | major | **已修** | 缩略图改为 `aria-pressed` 切换（`IllustrationScreeningGrid.tsx:202-204`），去掉复选框，裁切按钮悬停时出现（mixed 图第二张） |
| I2 | minor | **已修** | mixed 图中选中卡（较深的灰色柔边加勾选徽标）与未选卡（hairline）亮暗都能区分 |
| I3 | minor | **已修** | 全选 / 清空合并为一个开关（全选后显示「清空」，否则显示「全选」） |
| V1 | major | **17 侧已修** | 去掉区块标题和条目标题，页头「已确认」只出现一次；主视觉上残留的「已选」归 V2 |
| V2 | major | 属 18，仍未结 | 主视觉和角色候选仍是 2px 实色硬框加「已选」文字标签，未选候选还挂着「候选」标签 |
| V3 | major | **17 侧临时方案已修**，收拢归 18 | 行内操作悬停或聚焦时出现（`CrewCanvasDrawer.module.css:58-69`）；收拢成「调整 ▾」需要 18 提供组件变体 |
| V4 | major | 属 18，仍未结 | visual-finalize、characters、bible 中字段值仍在灰底盒里 |
| V5 | minor | **已修** | 主视觉 440×248（16:9），首屏可见角色定稿区开头 |
| X4 | major | 属 19 | 书库截图未变 |
| C1 | major | **已修** | 已确认且没改动时不渲染底栏（outline、illustrations 全选、visual-finalize）；mixed 有改动时出现「更新确认」；bible 未确认时为「确认并继续」 |
| C2 | major | **降为依赖 18**（见 B.6） | 测试 ID 和结构选择器已改为 `@value` 引入的类名；仍在改写 18 的组件内部样式 |
| C3 | minor | **已修** | 页头图标不再有底座 |
| C4 | minor | 属文档 | 未变 |

## B. 第二轮逐图

### 1. `session-rail-chain-{light,dark}`（对照 production-real、agent-panel）

R1 已修，选中玻璃卡和列表、按钮左右对齐，暗色下 canvas 15 < sunken 19 < raised 24 的阶梯清晰。没有新偏差，未结的只有 R2 / R3 两个 minor。

### 2. `session-rail-running-{light,dark}`（新增；对照 production-real）

**画面内容**：画师会话制作中。列表按 画风 / 角色 / 地点 / 章节 CG 分组；选中卡「第二章 晨光启程 · 制作中」底部有一条 2px 进度条；侧边栏「画师」行副行为「制作中」，计数为 1；顶栏有「制作中」和「停止」。

| ID | 级别 | 归属 | 偏差 | 证据 | 修正 |
| --- | --- | --- | --- | --- | --- |
| **P1** | **major** | 17（改动落在共享原语 `ProgressBar`） | **不定态进度条渲染成 100% 实色满条**：x 278–516 整段填满，亮色为 `--color-primary` 近黑 (22,24,29)，暗色为近白 (227,225,220)，是整个列表里最重的一笔。静态画面里看起来是「已完成」，开启 `prefers-reduced-motion` 后连扫光都没有，与 `Card.tsx:183-190` 注释「不定态绝不谎报百分比」的意图相反 | `Card.tsx:208`（`scaleX(percent === undefined ? 1 : …)`）；截图 y=609–610 | 不定态改为短段滑动：`value === undefined` 时 `.fill` 加 `data-indeterminate`，`width: 32%; transform: none; animation: progress-indeterminate 1.6s var(--ease-move) infinite;`，`@keyframes progress-indeterminate { from { translate: -100% 0 } to { translate: 320% 0 } }`。减弱动效时 `animation: none; width: 100%; background: var(--hairline-strong);`，退化为安静的底轨，而不是黑色满条。会话列表这个场景再把 fill 降为 `background: var(--color-on-surface-variant)`。CrewCard / CrewTopBar 的不定态也会受益。S |
| P2 | minor | 17 | 「画师」行的计数「1」与「制片」行的计数「1」外形相同，含义却不同：前者是 activeCount，后者是待确认数（警示色） | 截图 y≈654 对 y≈444 | 计数只用于待确认；制作中的角色只靠副行「制作中」表达。S |
| P3 | 属 16/21 | 16/21 | 会话卡预览显示「请调用 art_paint 工具绘制美术资产「cg-ch…」「资产「alice/casual/smile」已通过…」，泄露了工具名和资产 ID。根因与 X2 相同：派发提示词被存成了可见条目（`creator/src/app/runtime.ts:596-603` 取最后一条 `text` 作为 `lastTextPreview`） | 截图 y 245–575 | 由 16/21 修条目来源：派发条目不进入预览，或改用面向创作者的摘要。17 不需要改 |
| — | 备注 | 截图 | 选中运行卡底色为亮 (249,249,251) / 暗 (35,35,39)，不是 raised 255 / 24。[INFERENCE] 截图时鼠标停在卡上，`.hover-row` 叠在了指示器上方 | 实测 | 下一轮截图前把鼠标移出列表 |

> **第三轮：P1 已修。** 运行态是 x 279–353 的短段（75px，约占轨道 238px 的 32%），颜色降为变体色：亮 (74,78,87)，暗 (179,178,171)。`session-rail-running-reduced` 中是满宽安静底轨：亮 (193,195,201)，暗 (48,48,51)。见 `Card.tsx` 的 `progress-indeterminate`，`base.css` 的 keyframes 和减弱动效规则。

### 3. `session-rail-topic-form-{light,dark}`（新增；无基准，按 DESIGN.md）

**画面内容**：列表顶部展开 raised 白卡，依次是「选择讨论范围」、5 个范围 `Chip`（「规则调整」选中，实心）、主题输入框、「取消」「发起讨论」。

层级正确：表单卡抬升在 sunken 列表上，范围标签复用 `Chip` 并使用同心圆角，没有胶囊。

| ID | 级别 | 归属 | 偏差 | 修正 |
| --- | --- | --- | --- | --- |
| T1 | minor | 17（locales） | 占位文字「输入讨论主题，如：统一角色称呼」在约 200px 宽的输入框里被截断在半个字上 | 改为「如：统一角色称呼」（区块标题已说明是讨论），或改用单行自适应 `Textarea`。S |

### 4. `canvas-outline-{light,dark}`（对照 import）

O1 / O2 / C1 已修。页头和计数之间、行间的节奏干净，暗色下不再出现层级倒挂。未结的只有 O3 minor。

### 5. `canvas-illustrations{,-mixed}-{light,dark}`（对照 import-illustrations-real）

全选状态下没有底栏；一选一不选时出现「更新确认」，与「有改动才出现主操作」一致。选中靠柔边加勾选徽标，未选只有细线，裁切按钮悬停时出现，亮暗都能读清。没有新偏差。

### 6. `canvas-visual-finalize{,-characters}-{light,dark}`（对照 visual-workbench-real、visual-workbench-character-real）

**画面内容**：页头之下依次是画风描述、镜头基调、「主视觉与样张候选 / 场景 v2」、16:9 主视觉、「第一章主要角色定稿」；滚动到角色区后是「爱丽丝 · 深青色风衣… v3」和两列 3:4 候选（一张已选、两张候选）。

| ID | 级别 | 归属 | 偏差 | 证据 | 修正 |
| --- | --- | --- | --- | --- | --- |
| G1 | minor | 17 | **用 opacity 隐藏的操作行仍然占位，留下空洞**：visual-finalize 页头文字下方有 65px 空白（y 130–194；outline 同位置为 28px），characters 中条目标题和候选网格之间 46px（y 164–209），bible 中 42px（y 545–586）。看起来像有内容没加载出来 | `CrewCanvasDrawer.module.css:58-69`（`opacity: 0`）及 `:30-33`（key-art 隐藏了标题和头像，但操作行仍占一整行） | 在画布密度下让操作行浮起、不占位：`[data-canvas-density] :global(.dossierCard), [data-canvas-density] :global(.dossierAsset) { position: relative; }`，`[data-canvas-density] :global(:is(.dossierHeaderActions, .dossierAssetActions)) { position: absolute; inset-block-start: 0; inset-inline-end: 0; }`；key-art 布局下 `.dossierHeader` 只剩操作时同样处理。18 提供 `variant` 后随 C2 一起删掉。S |
| — | 属 18 | 18 | V2（硬框加「已选」/「候选」）和 V4（灰底字段盒）仍可见；角色候选每张都挂「画师绘制」，与「已选」「候选」叠在同一张图上 | 截图 | 见 C 节 |

> **第三轮：G1 已修。** 操作行改为绝对定位浮起（`CrewCanvasDrawer.module.css:16-24`）。visual-finalize 页头下的空白从 65px 降到 37px（y 130–166，与 outline 的 28px 相近）；characters 中条目标题紧接候选网格（原来 46px 的空洞已消失）；bible 中原 y 545–586 的空洞已消失。

### 7. `canvas-bible-{light,dark}`（新增；无基准，按 DESIGN.md）

**画面内容**：「作品设定集核对 · 待确认」，下方依次是分类 Tabs（角色 / 地点 / 画风 / 术语，各 1）、角色条目头「爱丽丝 · 已确认 · 主要角色 · 本作品」、性格 / 说话风格两个灰底盒、外形锚点灰底盒、三个标签 Chip、造型记录、「基准造型立绘与候选版本 · 已定稿 · v3」、两列候选（已选黑框、候选）；底栏主按钮「确认并继续」。

审计一.4 中最严重的四层套娃已经消除：抽屉里直接是内容，外层卡框也去掉了。

| ID | 级别 | 归属 | 偏差 | 证据 | 修正 |
| --- | --- | --- | --- | --- | --- |
| **L1** | **major** | 17 | **画布底栏主按钮与时间线确认卡主按钮同为「确认并继续」，确认的却是不同的门**：画布放行的是设定集核对，卡片放行的是第一章试玩验收（卡上写着「会改动已完成成果或产生高花费」）。同屏两个黑色主按钮文字完全一样，点下去会放行哪一道门，只能靠所在位置猜 | `CrewCanvasDrawer.tsx:415`；截图 x 347–445 与 x 1257–1380，y≈753 / 869 | 底栏文案按画布种类写出结果：未确认时为「确认目录」「确认插图选择」「确认设定集」「确认视觉定稿」，已确认且有改动时为「更新目录」「更新插图选择」「更新设定集」「更新视觉定稿」（只改 locales 和 `CrewCanvasDrawer.tsx:415` 的 key 映射）。确认后「继续」由流程自动推进，不需要写进按钮。S |
| B1 | minor | 17（隐藏）/ 18（组件） | 页头「待确认」紧挨条目「已确认」，读起来像 O2 那种矛盾；首屏标签有 已确认、主要角色、本作品、已定稿、已选、候选 共 6 个 | 截图 y 120–602 | bible 密度沿用 visual-finalize 的隐藏规则：条目头隐藏 `success` / `neutral` 标签和「本作品」，只保留 `冲突` / `未核对`（DESIGN.md:90 要求安静呈现）。「已定稿 / 已选 / 候选」随 V2 由 18 收口。S |

> **第三轮：L1 已修。** bible 底栏是「确认设定集」（截图 x 1257–1380，y≈869）；`CrewCanvasDrawer.tsx:77-108` 按画布种类映射「确认目录 / 更新目录」等四组文案。同屏不再有两个文字相同的主按钮。B1 仍为 minor。

### 8. `crew-producer-{light,dark}`、`library-{light,dark}`

与第一轮相比没有变化（S3、S4 的改动在截图上不可见，靠代码和对比度确认）。S1 / S2 仍为 minor 未结，X1 属 16，X4 属 19。

## C. 需要 18 承接的项

| ID | 级别 | 内容 | 17 侧收尾 |
| --- | --- | --- | --- |
| V2 | major | `DossierAssetSection.module.css:91-94` 中 `.thumbAdopted` 2px 实色硬框改为 `--accent-border-35` 柔边；`DossierAssetSection.tsx:258,360` 的「已选」文字改为 `.nl-check-badge`；未选候选不再显示「候选」；「画师绘制」来源标签只在悬停时出现或移到说明行 | 无 |
| V4 | major | `DossierDetail.module.css:113-139` 的 `.proseBox` / `.kvItem` 改为无框字段排版（标签 `--text-12` 变体色，值 `--text-14` / 1.75，字段间用 hairline 分隔） | 无 |
| V3 | major（17 已有临时方案） | 在 `DossierAssetSection` 上提供收拢变体：每个素材只留一个 ghost「调整 ▾」`Dropdown`（上传替换 / 找画师修改 / 找美术监修）；「编辑画风」改为铅笔 `IconButton` | 18 交付后删除 `CrewCanvasDrawer.module.css:58-69` 的悬停隐藏规则 |
| C2 | major（依赖） | 在 `DossierDetail` / `DossierAssetSection` 上提供显式 prop，例如 `variant="plain"`（无外框、候选两列、主视觉 16:9 单列）、`showStatus={false}`、`showScope={false}`、`actions="collapsed"`。17 现在通过 `@value` 引入 18 的类名去改写其内部样式，还把 `.nl-btn-primary` 强行改成次要外观（`CrewCanvasDrawer.module.css:1-69`）。类名改了只会静默失效，原语门禁也看不到 | 18 交付后把 `CrewCanvasDrawer.module.css:1-69` 换成传 prop，G1 和 B1 的隐藏规则一并删除 |

## D. 第二轮仍缺的证据

1. `prefers-reduced-motion: reduce` 下的 session-rail-running，用来验证 P1 修复后的静态退化态。
2. 鼠标移出列表后重拍 session-rail-running，排除 hover 叠色。
3. 1100×800 下打开画布（clamp 落到 420px），检查主对话列和确认卡折行。
4. 插图缩略图的键盘聚焦态（`--shadow-focus` 与勾选徽标叠放）。
5. 侧边栏角色「已停止」状态。

## E. 第二轮未结 blocking / major 清单

**17 负责（未结 major 2 条，均为 S）**

| ID | 级别 | 一句话 | 修正摘要 |
| --- | --- | --- | --- |
| P1 | major | 运行中会话的不定态进度条渲染成 100% 实色满条，暗色下是近白的最重一笔 | `ProgressBar` 不定态改为 32% 短段滑动；减弱动效时退化为 `--hairline-strong` 底轨；会话列表 fill 用变体色 |
| L1 | major | 画布底栏与时间线卡同为「确认并继续」，确认的是不同的门 | 底栏按画布种类写出结果：「确认设定集 / 确认目录 / 确认插图选择 / 确认视觉定稿」，以及对应的「更新…」 |

**需要 18**：V2、V4（major）；V3 收拢变体、C2 prop API（17 已有临时方案，18 交付后由 17 删除覆盖样式）。

**其他任务**：X2 blocking（16/21，含会话卡预览 P3）；X1、X3（16）；X4（19）。

---

# 第三轮复核（2026-12-11 22:27 重拍，终轮）

- 复核对象：`task17/shots/` 共 26 张，新增 `session-rail-running-reduced-{light,dark}`；工作树 `ac-17` 当前 diff（`Card.tsx`、`base.css`、`CrewCanvasDrawer.*`）。
- `library-*` 字节与上一轮一致；`crew-producer-dark` 字节一致；`crew-producer-light` 只差 8 字节，看不出差异。

## F1. 第二轮 17 负责项的状态

| ID | 第二轮级别 | 第三轮状态 | 依据 |
| --- | --- | --- | --- |
| P1 | major | **已修** | 见 B.2 的第三轮注记：短段约 32%，用变体色；减弱动效下为满宽 hairline 底轨 |
| L1 | major | **已修** | 见 B.7 的第三轮注记 |
| G1 | minor | **已修** | 见 B.6 的第三轮注记 |
| P2、T1、B1、S1、S2、R2、R3、O3 | minor | 未结 minor | 截图未变；修法见各节 |

## F2. 第三轮新增偏差

| ID | 级别 | 归属 | 偏差 | 证据 | 修正 |
| --- | --- | --- | --- | --- | --- |
| G2 | minor（[INFERENCE]，没有悬停截图） | 17（临时方案）/ 18 | 操作行浮起后不再占位，但悬停时会盖在同一行文字上：素材头「爱丽丝 · 深青色风衣配暖白内搭 · 平静自然凝视前方 v3」占到 x≈1256，右侧只剩约 120px，放不下上传 / 找画师 / 找监修三个按钮 | `CrewCanvasDrawer.module.css:16-24`；`canvas-visual-finalize-characters` y≈157 | 浮起的操作行补一层底：`background: var(--surface-overlay); border-radius: var(--radius-inset); box-shadow: 0 0 0 4px var(--surface-overlay);`，盖住时文字不会和按钮叠在一起；最终随 V3 收成单个「调整 ▾」，宽约 72px，基本放得下。S |
| — | 备注 | 截图 | 运行卡底色仍为 249 / 35，不是 raised 255 / 24。[INFERENCE] 截图时鼠标仍悬停在卡上；这不影响 P1 的判断 | 实测 y 600 | 截图前加 `page.mouse.move(0, 0)` |
| — | 备注 | — | 暗色减弱动效下的底轨 (48,48,51) 叠在卡面 (35,35,39) 上，对比度约 1.2:1，几乎看不出来。「制作中」标签已经承担了状态，所以这条底轨只作提示，可以接受；需要更明显时改用 `--color-outline` | 实测 y 609 | 不需要改 |

## F3. 仍缺的证据（不阻塞结论）

1. 画布条目悬停态，用来确认 G2 是否真的遮挡文字。
2. 1100×800 下打开画布（clamp 落到 420px）。
3. 插图缩略图的键盘聚焦态。
4. 侧边栏角色「已停止」状态。

## F4. 终轮未结 blocking / major 清单

**17 负责：无。** 本轮没有 17 负责的未结 blocking 或 major；P1、L1 已修，其余只剩 minor（P2、T1、B1、G2、S1、S2、R2、R3、O3）。

**交给 18**

| ID | 级别 | 内容 |
| --- | --- | --- |
| V2 | major | 候选选中态：2px 实色硬框加「已选」/「候选」文字，改为 `--accent-border-35` 柔边加 `.nl-check-badge`（`DossierAssetSection.module.css:91-94`，`DossierAssetSection.tsx:258,360`）；「画师绘制」来源标签不再常驻 |
| V4 | major | 字段值灰底盒（`DossierDetail.module.css:113-139` `.proseBox` / `.kvItem`）改为无框字段排版 |
| V3 | major（17 有临时方案） | `DossierAssetSection` 提供收拢变体「调整 ▾」，同时解决 G2 |
| C2 | major（依赖） | `DossierDetail` / `DossierAssetSection` 提供 `variant="plain"`、`showStatus`、`showScope`、`actions="collapsed"` 等 prop；交付后 17 删掉 `CrewCanvasDrawer.module.css:1-69` 中经 `@value` 改写 18 内部样式的规则，以及对 `.nl-btn-primary` 的降级 |

**交给 16（含 21）**：X2 blocking，时间线显示提示词原文和 NVS 片段，会话卡预览泄露工具名和资产 ID（P3，`runtime.ts:596-603`）；X1 major，确认卡实现术语、灰底字段框、双层顶栏；X3 major，链路条灰底和两行彩色徽标。

**交给 19**：X4 major，书库作品卡「待确认」重复两次并用了 error 红色。
