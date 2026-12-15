# 66: 37 视觉复核返工：去掉剧本弹窗滥用、1280 分屏收敛、隐藏行内原始标记语法与原文/会话/预览打磨

**Effort:** v8-rebuild
**Blocked by:** 37, 64
**Covers:** W3
**Files:** `packages/ui/src/features/{source,script,sessions}/**`、`packages/ui/src/kit/{chat,data,overlay}/**` 中直接相关原语（`MessageList`、`ImpactList`、`Popover`/`Dropdown`、`CandidateCompare`）、`DESIGN.md`（同步）、对应 locales、`tests/e2e-v8/{source,script,script-source}.spec.ts`（仅在 DOM/交互方式改变时同步定位，不放宽断言）
**Read first:** `.workflow/evidence/v8-rebuild/37/independent-review.md`；`DESIGN.md`；`.workflow/research/ux-v8-brief.md`
**Base commit:** 8886ff97a87c4791158d0dbf293c4edcdfdbfad6

- [x] blocking R1：去掉剧本内 4 处居中 `<Dialog>` 滥用——`script-images` 改 T2 流内切换并复用 `CandidateCompare`（固定比例框 + 1px `--hairline` 内描边，全屏只保留一个 `variant="primary"`）；`line-menu`（`+ 插入行`、说话人、`@`、批量改说话人/移至场次）改锚点 `Popover`/`Dropdown`，底部 `+ 插入行` 直接新起同说话人行；`script-rewrite` 与 `script-conflict` 改流内对照，修 `Apply.tsx` 指令黏连（`背景表情`）与 conflict 无逐句 diff 问题
- [x] blocking R2：`<1440px` 开 `script-source` 原文对照时自动收起左列目录、收紧 `.speechRow` 行首槽，消除 1280×800 中列 7–8 字/行与孤字换行；用场顶内联画面条替代 `SceneSource.tsx` 原生 `<details>`
- [x] blocking R3：`script-inspector` 正文保持纯文本，严禁在文学台词中输入/展示 `{speed 1}{ruby ...}{em}...{/em}{/ruby}{/speed}{wait 1}` 原始标记语法，标记以可移除标签行管理；细节面板改为抬起卡，补「旁白」分段、补输入框标签与 30px 对齐、区分重复的「× 表情」、修正素材下标跳号
- [x] major R4（原文阅读器）：`bible-source-search` 跳转跨卷后左列 `ChapterNav` 滚动同步高亮；去掉 `highlight`/`search` 顶部指向当前同章同段的冗余 `↗` 引用；`<mark>` 补内边距、插图补 1px `--hairline`
- [x] major R5（应用与在途）：`Apply` 逐句清晰对照；修 `ImpactList` 沉中沉；`script-inflight` 在途任务移入规范卡体并补成员头像与步骤名
- [x] major R6（会话面板）：修 `MessageList` 用户引用贴左错位；成员消息底部「引用」不常驻成空标题；「流程派发」改用系统样式而非用户气泡；副标题改规范职务名（去掉「总编剧」）
- [x] major/minor R7（预览与导航细节）：`script-preview` 用编辑预览字号而非全屏播放器 30px/78%，内心独白取消斜体；一级页 `/source`、`/script` 去掉误带的 `<` 返回箭头；未发布章状态词改为「等待」（按 `DESIGN.md`）；对齐 1920 右列 `Tile` 与头像规范

## Check

1. `NL_REPLAY=strict pnpm check && pnpm build && pnpm check:boundaries && pnpm exec stylelint "packages/ui/src/**/*.css"` → 退出 0
2. `NL_SHOTS_DIR=.workflow/evidence/v8-rebuild/66/shots <headless> pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/source.spec.ts tests/e2e-v8/script.spec.ts tests/e2e-v8/script-source.spec.ts` → 全绿，三档亮暗截图写入
3. 换一个新的 `design-advisor`，用 66 的截图对照 `37/independent-review.md` 逐条复查，所有 blocking 和 major 都关闭（结论写到 `.workflow/evidence/v8-rebuild/66/recheck.md`）

## Progress

- Check after: 2d31988b — 严格检查、构建、边界、样式通过；剧本与原文三份 Electron 5/5。联合验收发现设定集内嵌原文丢失返回回调，修复后 typecheck、构建及 bible/source 3/3 通过（66/fix-e2e.log）。
- Review: waived - 按指定关口集中审查，独立设计复检 Recheck66 通过（66/recheck.md）; user, 2026-12-15
