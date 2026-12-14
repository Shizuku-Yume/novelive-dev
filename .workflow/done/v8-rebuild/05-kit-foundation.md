# 05: 界面控件库基础：样式分层、Token、输入与基础控件

**Effort:** v8-rebuild
**Blocked by:** 01
**Covers:** W1, W3
**Delivers:** `playwright.v8.config.ts`、`tests/e2e-v8/support/shoot.ts`、kit 基础原语
**Files:** `packages/ui/src/kit/{controls,content}/**`, `packages/ui/src/kit/index.ts`, `packages/ui/src/styles/**`, `packages/ui/src/components/**`（迁入 kit 后删除）, 全部 ui 导入点（机械改路径）, `stylelint.config.mjs`, `scripts/check-ui-components.mjs`, `scripts/design-guard-allowlist.json`, `DESIGN.md`, `packages/ui/src/dev/KitGallery.tsx`, `playwright.v8.config.ts`, `tests/e2e-v8/support/shoot.ts`, `tests/e2e-v8/kit.spec.ts`
**Read first:** `.workflow/specs/v8-rebuild.md`「五、界面控件库」；`.workflow/research/v8-ui-kit-audit.md`；`.workflow/research/ux-v8-brief.md`「一、版面体系」「二、硬规则」；`.workflow/research/prototype-v8/``kit.css`、`kit.js`；`.workflow/research/ux-direction-v7.md`「DESIGN.md」表；`.workflow/research/v8-plan-review.md` 重要问题「UI kit」
**Check:** `NL_REPLAY=strict pnpm check && pnpm build && NL_SHOTS_DIR=.workflow/evidence/v8-rebuild/05/shots xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/kit.spec.ts` → 行为断言全绿，截图按 1280×800 / 1440×900 / 1920×1080 × 亮暗写入；再由 `design-advisor` 以 `.workflow/research/../evidence/agent-crew/direction-2026-12-12/shots-v8/` 的 `settings-*`、`library-*`、`studio-*` 中对应控件 同名截图和 `.workflow/research/../evidence/agent-crew/baseline-0.2.0/` 为准逐张复核，结论写 `.workflow/evidence/v8-rebuild/05/design-review.md`，无未结 blocking / major (on base: fails：`playwright.v8.config.ts` 与 spec 尚不存在)
**Base commit:** 8a19f326eb093453e5609a9bcd52270a1683ce20

- [x] Token：会话面板宽、图格尺寸与三种主图上限、列宽 240/260/280/300/320/340/420、阅读宽 720/760/820/880、行高、标签宽、紧凑页头、系列色 `--c1…--c6`（亮暗）、滚动渐隐、`--radius-control-inset`；亮色改冷白，图片圆角 16 / 12 / 6
- [x] `controls`：`Button`（36 / sm 30）、`IconButton`（32 / 页头 36）、`SegmentedTabs`、`SlidingIndicator`、`ExpandableSearch`（图标 → 240px，Ctrl+F / Ctrl+K）、`Field`、`TextInput`、`Textarea`、`NumberInput`、`Slider`、`ColorInput`、`Select`、`Toggle`、`Checkbox`、`FileDrop`、`Stepper`、`FlowRail`、`FollowGlobalField`；`content`：`Card`（自带 24 内边距）、`ListRow`、`KvRow`、`SectionLabel`、`StatusWord`、`StatusTag`、`Chip`、`ProgressMeter`、`EmptyState`、`MetaLine`、`Collapse`
- [x] `components/` 中纯展示组件迁入 kit 并删除原目录，不留别名；`ModelPreflightNotice`、`SourceParagraphPopover` 拆为纯展示原语，数据逻辑暂放调用页
- [x] 样式分层落地：`styles/` 只放 Token、字体、重置与 base 工具类；kit 每个原语一个 CSS Module
- [x] 门禁：版面尺寸只取 Token（函数内尺寸同样）、页面与 feature 样式不得重定义或覆盖 kit 内部选择器、只能从 kit 出口导入、kit 不得调用 IPC；这些规则以现状为基线，计数只减不增
- [x] 清零 ui 侧 lint 警告中属于 `styles/` 与被迁组件的部分（`GradientCover.module.css`、`styles/base.css` 等）；`controls.css` 属播放器，归 41
- [x] `DESIGN.md` 按规格第五节与 v7 文档「DESIGN.md」表改写版面、导航、播放器、动效、排版与滚动、文案和控件规格
- [x] Delivers：`playwright.v8.config.ts` 与 `tests/e2e-v8/support/shoot.ts`（三档 × 亮暗截图，字体与图片就绪后拍摄），供 06–08、30–46 使用
- [x] 落实 `.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 49）：验收场景（实现） S03、S04

## Progress

- Check after:
  - `.workflow/evidence/v8-rebuild/05/check.log`（`exit=0`：`NL_REPLAY=strict pnpm check`、`pnpm build`、`tests/e2e-v8/kit.spec.ts` 4/4）
  - `.workflow/evidence/v8-rebuild/05/suite.log`（`exit=0`：含 `tests/e2e/agent-crew-w4-journey.spec.ts` 1/1 与 `playwright.v8.config.ts` 4/4）
  - `.workflow/evidence/v8-rebuild/05/shots/`（12 张 PNG：`kit-{1280,1440,1920}-{light,dark}.png` 与 `kit-content-{1280,1440,1920}-{light,dark}.png`，尺寸精确对应 1280×800 / 1440×900 / 1920×1080）
  - `.workflow/evidence/v8-rebuild/05/design-review.md`（`design-advisor` 第 2 轮复核：0 blocking、0 major，剩余 minor 记入 `followups.md`）
- Review: pass (base 46a4e9fd2cd2a132f3c6660ff75a9a6b5f494544, reviewer oracle)
- 合并基线：第 2 轮复核后已快进合入 `v8-rebuild/integration` 至 `5ea69bd0c106e833fcd61f18f1091e459ebc40df`（仅 `packages/creator` 与边界测试，零重叠），并在新基线上重跑上述最终 `check.log` 与 `suite.log`（均为 `exit=0`）。
- 未结事项：输入框材质口径（m1）与滚动渐隐（归任务 06）已记入 `followups.md`，待所有者签收。
