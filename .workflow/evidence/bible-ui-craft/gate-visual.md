# Gate visual review — bible-ui-craft (Task 05, step 2)

Captured headless (Xvfb) on the integrated `bible-ui-craft/integration` build in
`/home/shizuku/Project/Novelive-worktrees/bc-05`, throwaway profiles + fixture-seeded
projects only (no real user data, no network; replay fixtures for the synthesis
conflict seed). Capture script: `/tmp/bc-05/visual-capture/capture.mts` (scratch, not
in repo). Every screenshot below was inspected pixel-by-pixel by the capture worker;
a `design-advisor` subagent independently reviewed the same files. Advisor claims
were each verified against the pixels and the code before adoption — disproven
claims are listed at the end with the verdict.

Evidence directory: `/home/shizuku/Project/Novelive-omp-artifacts/bible-ui-craft-2026-12-05/evidence/gate/`

## Captured screenshots (19)

设定集 dark+light × 1440×900+1920×1080 (characters clean ×4, conflict ×4),
inline edit active, relations / locations / timeline / foreshadowing / glossary tabs
(dark 1440×900), narrow 1280×900 with Agent panel docked, plus Library / Production /
Editor / Usage in dark 1440×900.

Verified passing aspects (no findings): CJK headings are crisp real-weight 700
everywhere (zoomed 小夏 / 设定集 / 书库 / 用量统计 / 黄昏·制作 / 编辑器 at 2–4× —
no synthesized faux-bold smearing); quiet 未核对 presentation (gray small tags or
plain text, never bright pills); zero raw internal IDs (`综合候选：character/new-character-`
never appears; index rows show entry names, glossary shows terms); no legacy 460px
modal candidate drawer anywhere; no bare floating pencils (empty fields show
点击补充… ghost placeholders); inline editing is zero-jump with soft fill + focus
shadow per DESIGN.md; overlay scrollbars are the app's own token-styled thumbs
(not system scrollbars — see disproven claims); dark surface ladder readable;
theme switching works in both directions; Agent panel docks over the right side and
the dossier aside correctly stacks at narrow width.

## Findings

| # | screenshot | finding | severity | suggested fix (+ files) |
| 1 | bible-glossary-dark-1440x900 | **术语表溢出卡片，「原文出处」列被裁掉**。表头只剩「原文」两字贴在卡片右缘、被截断；行内「出现位置（N）」开关只剩「出现」两字，其余溢出卡片不可见——出现位置展开功能在术语页事实上不可用。根因：`table-layout: fixed` + `.colSource { width: 1%; white-space: nowrap }`，nowrap 内容无法收缩进 1% 列宽，只能溢出表格。 | **blocking** | `packages/ui/src/pages/bible/GlossaryTable.module.css`：给 `.colSource` 真实宽度（约 9–10em）并保持 nowrap；`.tableWrap` 加 `overflow: hidden` 或让表格 `width: 100%` 真正收进卡片；用 1440×900 截图复验「出现位置（N）」完整可读且可点。 |
| 2 | bible-glossary-dark-1440x900 | **注音列过窄，幽灵占位逐字换行**。12% 列宽下「点击补充注音…」碎成 4 行（点击/补充/注/音…），行高被撑到 ~110px+，整表排版崩坏。 | **blocking**（与 1 同一张表，一次修） | 同文件：重分列宽（原文写法/作品写法 ~14–16%，注音 ≥7em 或改 nowrap+省略），空字段占位用 `white-space: nowrap; overflow: hidden; text-overflow: ellipsis`（涉及 `EditableText` 空态渲染 `packages/ui/src/pages/bible/EditableText.tsx` / `.module.css`）。 |
| 3 | bible-characters-clean-dark/light（全部 bible 截图） | **索引搜索框是没接设计系统的浏览器默认样式**：直角（UA 默认 2px）、亮色硬边框、暗色下扁灰填充 / 亮色下白底黑框，与全app圆角玻璃输入框（`Form.module.css .input`：`--radius-md` + `--white-80` 边 + `--white-60` 底）完全不一致，占位符对比度也低。根因：`IndexPane.tsx` 的 input 只挂了 `nl-input`（该类只有 transition/focus 覆盖，没有基础视觉），从未获得 `.input` 的 token 造型。 | **major** | `packages/ui/src/pages/bible/BiblePage.module.css` 的 `.indexSearchBox input` 补齐 token 造型（border/background/radius/高度 36px 与按钮阶梯一致），或复用 Form 的 `.input` 样式；亮暗两套复验。 |
| 4 | bible-conflict-dark/light（全部冲突截图） | **对照栏标签色与内容语义相反**：左侧「已确认（原值）」标签是绿色调、右侧「新提取」标签是红/鲑粉色调；而下方 diff 内容按惯例左红（删除）右绿（新增）。标签色既与 diff 惯例反、也与同栏内容色反，读起来矛盾。（注：diff 本身是字符级高亮——原值侧只有 `d` 带删除线红底、新值侧只有 `v` 带绿底，advisor 称“整词高亮”不成立。） | minor | `packages/ui/src/pages/bible/BiblePage.module.css`（`conflictPaneLabel` / `conflictPaneOld/New`）：统一为 diff 惯例——原值侧红调标签、新提取侧绿调标签；或两侧标签都用中性 `--color-outline`，只让字符高亮带色。 |
| 5 | bible-conflict-dark/light | **冲突提示行是机器口径文案**：对照块内提示行显示「综合冲突：Ava · 更新」。虽非内部 id（含条目名，非验收禁止的 `综合候选：character/new-character-` 形态），但与同块标题「与已确认内容冲突」语义重复且“综合冲突”是流程黑话。 | minor | `packages/creator/src/bible/editing/sources.ts` 的 prompt 生成（约 line 245/260）改为创作者视角一句，如「第一卷综合提出：改名 Ava」；或 UI 侧 `useBibleProjection.ts` 渲染时不再直出 proposal.prompt。 |
| 6 | bible-conflict-dark-1440x900 等 | 头部主操作「2 处冲突待处理」横向 padding 偏紧，文字几乎贴到圆角两端（约 4px），比同页其它主操作局促。 | minor | `packages/ui/src/pages/bible/BiblePage.module.css`（`bible-conflict-cta` 样式）或 Button size 阶梯，左右补到 `--space-3` 级。 |
| 7 | bible-timeline-dark-1440x900 / bible-foreshadowing-dark-1440x900 | 选中行高光无横向内距：timeline「第 N 章」与 foreshadowing 描述文字都贴上高光左缘（根因：`ForeshadowingView.module.css` `.row` 为 `padding: var(--space-3) 0`——横向 0；timeline 同款）；且 timeline 行间断处的竖向时间轴细线不连续（相邻行各绘一段，缝隙肉眼可见）。 | minor | `packages/ui/src/pages/bible/ForeshadowingView.module.css` 与 `TimelineView.module.css`：`[data-focused]` 行补横向 padding（或负 margin 外扩高光）；时间轴轨道用贯穿整列的连续伪元素。 |
| 8 | bible-characters-clean-light-1440x900 / light-1920x1080 | 亮色主题字段标签（别名/身份/性格…）、未核对标记等 `--color-outline` 次要文字对比度偏低（像素实测约 4:1 上下，11–13px 字号低于 4.5:1 舒适线）。深色主文字无问题。 | minor（全局 token，建议记 follow-up 而非 gate 内改） | `packages/ui/src/styles/` 亮色 `--color-outline` 略加深（advisor 建议 `#6B6A63` 量级）；属全局 token，影响面超出设定集，建议入 followups。 |
| 9 | production-dark-1440x900 | 制作页章行状态列不对齐：01 行「已发布」与 02 行「制作中」chip 右缘错位明显（行内状态区宽度不统一）；顶部模型 preflight 横幅把 12 个角色的同一句原因逐行重复，噪音很大（内容真实，非本 effort 引入）。 | minor（均为既有行为，建议 follow-ups） | `packages/ui/src/pages/production/Production.module.css` 章行状态区定宽/右对齐；`ModelPreflightNotice` 相同原因合并成一句。 |
| 10 | usage-dark-1440x900 | 日期范围输入框带浏览器原生日历图标（UI 其余图标全部是 lucide 细线 1.8）。 | minor | `packages/ui/src/pages/usage/`（日期 input）：`::-webkit-calendar-picker-indicator` 换 token 色或隐藏并挂 lucide 触发。 |
| 11 | bible-inline-edit-dark-1440x900 | 编辑态输入框背景在卡片右缘前 ~75px 戛然而止，编辑区宽度显得随意；编辑态与悬停态都只有淡填充，不易分辨当前是否正在编辑。 | minor | `packages/ui/src/pages/bible/EditableText.module.css`：编辑态宽度铺满字段列；聚焦时叠加 `--shadow-focus`（规范已有此 token）以区分悬停。 |

## Disproven advisor claims (verified not-a-defect)

- **“整词 diff 高亮”** — 误报。放大 3–4× 后确认是字符级：原值侧仅 `d` 红底删除线、新值侧仅 `v` 绿底，其余字符无高亮；与 m2-bible.spec.ts 的 span 级断言一致。
- **“主区域右缘是系统滚动条”** — 误报。那是 app 自绘 OverlayScrollbar thumb（token 色、圆头、覆在内容上）；m2-bible.spec.ts 的原生滚动条扫描（`scrollbarWidth`/`::-webkit-scrollbar` 检测）在同一页面断言为 0。DESIGN.md 禁的是系统滚动条，不禁止自家覆盖滚动条。
- **“1920 宽屏档案卡右侧大片留白是缺陷”** — 设计本意。`CharacterDetail.module.css` 注释明确：卡占满阅读列、卡内字段上限 68ch 散文宽；容器 ≥1360px 才并排 320px 侧栏。1440 窗口下容器不足 1360px 故侧栏堆叠，属既定断点行为。如需改进属重新设计，不在 gate 缺陷范围。
- **“关系/时间线行的未核对不是 chip 而是纯文字”** — DESIGN.md 明示「未核对」安静呈现可用「灰底小标签**或普通文字**」，纯文字合规。
- **“地点卡片固定宽度右侧留白”** — DESIGN.md 卡片网格规范（一行最多 3 张、放不下换行）即固定卡片宽，2 张卡时的右侧留白是网格的正常结果。

## Requirement coverage notes

- 全部要求的画面均已捕获：characters clean unreviewed（暗/亮 × 1440/1920）、inline conflict diff active（暗/亮 × 1440/1920）、inline field editing active、relations、locations、timeline、foreshadowing、glossary、窄宽 + Agent panel docked（1280×900，面板覆盖右侧、情境侧栏正确堆叠）、Library/Production/Editor/Usage 暗色。
- 冲突状态通过应用自身的综合管线种子（`tests/fixtures/cassettes/m1a-synthesis` replay cassette + 改写冲突集，与 m2-bible.spec.ts 同路径）注入——非手改 UI 状态。
- 未覆盖：timeline/foreshadowing/glossary 仅有暗色（任务原文只要求 characters 与 conflict 双主题；其余分类页签未要求双主题）。
