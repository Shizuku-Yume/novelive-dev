# 06: 界面控件库：版面、媒体、目录、反馈、会话与比较原语

**Effort:** v8-rebuild
**Blocked by:** 05
**Covers:** W3
**Delivers:** kit 复合原语（`ChapterNav`、`ChatPanel`、`Popover`、`CandidateCompare`、`ImpactList` 等）
**Files:** `packages/ui/src/kit/{layout,media}/**`, `packages/ui/src/kit/index.ts`, `packages/ui/src/dev/KitGallery.tsx`, `tests/e2e-v8/kit.spec.ts`, `DESIGN.md`（版面与媒体规格节）, `packages/ui/src/kit/{data,feedback,chat,compare}/**`, `DESIGN.md`（控件规格节）
**Read first:** `.workflow/specs/v8-rebuild.md`「五」layout、media 两行；`.workflow/research/ux-v8-brief.md`「一」「二」1–3、三.6–11；`.workflow/research/prototype-v8/``kit.css`；`.workflow/specs/v8-rebuild.md`「五」data、feedback、chat、compare 四行；`.workflow/research/ux-v8-brief.md` 三.5、三.7、三.10、三.12、二.8；`.workflow/research/prototype-v8/``kit.js`（`chapterNav`、`openChat`）
**Base commit:** 9d284fa1b7803a4f540deb42190b962bec52bdcc

- [x] 本任务由原 06、07 合并而成（2026-12-14 计划修订），以下各项与 `## Check` 全部完成才算完成
- [x] wire `playwright.v8.config.ts`、`shoot.ts` 与基础控件 from 05
- [x] `layout`：`StandardPage`（T1：最大 1280、左右 48、标题 32/700、「‹ 父级名」）、`WorkbenchPage`（T2：页头 64、面板圆角 20 铺满、底部 12）、`CompactHeader`、`BackLink`、`Panel`、`Pane`（各宽度变体，hairline 分隔，各自滚动）、`ReadingColumn`、`StageShell`、`ScrollArea`、`OverlayScrollbar`；1440 与 1600 两个断点收起右列
- [x] `media`：`Tile` 全部变体（表情 120×120、立绘 180×240、场景 240×135、造型 90×120、画风 120×90、重画 160×120、画面条 64、封面、头像）、`TileGrid`（列数随宽度、格子不放大）、`TileActions`（悬停或键盘聚焦才显示）、`ZoomImage`（`min(420px,45vh)`、地点 `min(360px,40vh)`、剩余空间三种，contain）、`RoleAvatar`（J 组占位）、`WorkCover`
- [x] 画廊断言：三档宽度无溢出；T2 只有内容列滚动、滚轮不串区；图格尺寸不随窗口变化
- [x] `data`：`ChapterNav`（唯一卷章场目录：行模型与稳定身份、展开场次、批量选择、拆合调序与「不参与改编」操作槽、500 章流畅）、`VolumeList`、`NeedGrid`、`KpiGrid`、`SeriesChart`（只用 `--c1…--c6`）、`DataTable`、`SortableList`（拖动让位）、`SelectionToolbar`、`Citation`
- [x] `feedback`：`Toast`、`Banner`、`Dialog`、`Popover`（宽 380、最高 70vh、锚定）、`Drawer`、`Skeleton`、`LoadingState`、`ConfirmBar`
- [x] `chat`：`ChatPanel`（右侧覆盖、不透明、无遮罩、最大化同底色）、`MessageList`、`Composer`（面板内向上展开 ≤ 一半、粘贴图片与预览）、`ContextChips`、`DecisionCard`、`ActionCard`（文字差异或前后预览图）、`AttachmentStrip`
- [x] `compare`：`CandidateCompare`（`minmax(440px,1fr)`、图高 220、选中描边与勾标）、`ImpactList`（逐项处置选择）
- [x] 全部纯展示、不调用 IPC，样式只取 Token；画廊在三档宽度下无溢出，键盘焦点可见
- [x] 落实 `.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 47）：验收场景（实现） S03

## Check

两条是同一条 kit 命令，只跑一次；完整套件（`NL_REPLAY=strict pnpm check && pnpm build`）落地前只跑一次。

1. （原 06）`NL_REPLAY=strict pnpm check && pnpm build && NL_SHOTS_DIR=.workflow/evidence/v8-rebuild/06/shots xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/kit.spec.ts` → 行为断言全绿，截图按 1280×800 / 1440×900 / 1920×1080 × 亮暗写入；视觉复核不在窗口内做，由主会话合入后独立执行，对照 v8 原型的 `studio-*`、`bible-*`、`asset-error-*`、`review-visual-*`、`library-*` 同名截图与 0.2.0 基线（规格「九」） (on base: fails：`playwright.v8.config.ts` 与 spec 尚不存在)
2. （原 07）`NL_REPLAY=strict pnpm check && pnpm build && NL_SHOTS_DIR=.workflow/evidence/v8-rebuild/06/shots xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/kit.spec.ts` → 行为断言全绿，截图按 1280×800 / 1440×900 / 1920×1080 × 亮暗写入；视觉复核不在窗口内做，由主会话合入后独立执行，对照 v8 原型的 `script-*`、`studio-*`、`redraw-candidates-*`、`notifications-*`、`player-chat-*`、`usage-*` 同名截图与 0.2.0 基线（规格「九」） (on base: fails：`playwright.v8.config.ts` 与 spec 尚不存在)

## Progress

- Check after: `.workflow/evidence/v8-rebuild/06/check.log`（`exit=0`：`NL_REPLAY=strict pnpm check` 128/128 单测文件 / 1717/1717 用例、`pnpm build`、`tests/e2e-v8/kit.spec.ts` 16/16）；`.workflow/evidence/v8-rebuild/06/suite.log`（`exit=0`：含 `tests/e2e/agent-crew-w4-journey.spec.ts` 1/1 与 `playwright.v8.config.ts` 16/16）；`.workflow/evidence/v8-rebuild/06/shots/`（60 张 PNG：10 组 × 3 档视口 1280×800 / 1440×900 / 1920×1080 × 亮暗）；`.workflow/evidence/v8-rebuild/06/acceptance-map.md`（只读 `scout` 逐项核对：92/92 已对应，0 缺）
- Review: waived - 逐任务代码审查改为验收对账（acceptance-map.md）; user, 2026-12-14
- 未结事项：逐屏视觉复核由主会话在合入后独立执行，最终结果待所有者签收。
