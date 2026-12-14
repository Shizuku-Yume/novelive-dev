# 06: 界面控件库：版面与媒体

**Effort:** v8-rebuild
**Blocked by:** 05
**Covers:** W3
**Files:** `packages/ui/src/kit/{layout,media}/**`, `packages/ui/src/kit/index.ts`, `packages/ui/src/dev/KitGallery.tsx`, `tests/e2e-v8/kit.spec.ts`, `DESIGN.md`（版面与媒体规格节）
**Read first:** `.workflow/specs/v8-rebuild.md`「五」layout、media 两行；`/home/shizuku/Project/Novelive/.workflow/research/ux-v8-brief.md`「一」「二」1–3、三.6–11；`/home/shizuku/Project/Novelive/.workflow/research/prototype-v8/``kit.css`
**Check:** `NL_REPLAY=strict pnpm check && pnpm build && NL_SHOTS_DIR=/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/06/shots xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/kit.spec.ts` → 行为断言全绿，截图按 1280×800 / 1440×900 / 1920×1080 × 亮暗写入；再由 `design-advisor` 以 `/home/shizuku/Project/Novelive/.workflow/research/../evidence/agent-crew/direction-2026-12-12/shots-v8/` 的 `studio-*`、`bible-*`、`asset-error-*`、`review-visual-*`、`library-*` 同名截图和 `/home/shizuku/Project/Novelive/.workflow/research/../evidence/agent-crew/baseline-0.2.0/` 为准逐张复核，结论写 `/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/06/design-review.md`，无未结 blocking / major (on base: fails：`playwright.v8.config.ts` 与 spec 尚不存在)
**Base commit:** 9d284fa1b7803a4f540deb42190b962bec52bdcc
**Status:** active

- [ ] wire `playwright.v8.config.ts`、`shoot.ts` 与基础控件 from 05
- [ ] `layout`：`StandardPage`（T1：最大 1280、左右 48、标题 32/700、「‹ 父级名」）、`WorkbenchPage`（T2：页头 64、面板圆角 20 铺满、底部 12）、`CompactHeader`、`BackLink`、`Panel`、`Pane`（各宽度变体，hairline 分隔，各自滚动）、`ReadingColumn`、`StageShell`、`ScrollArea`、`OverlayScrollbar`；1440 与 1600 两个断点收起右列
- [ ] `media`：`Tile` 全部变体（表情 120×120、立绘 180×240、场景 240×135、造型 90×120、画风 120×90、重画 160×120、画面条 64、封面、头像）、`TileGrid`（列数随宽度、格子不放大）、`TileActions`（悬停或键盘聚焦才显示）、`ZoomImage`（`min(420px,45vh)`、地点 `min(360px,40vh)`、剩余空间三种，contain）、`RoleAvatar`（J 组占位）、`WorkCover`
- [ ] 画廊断言：三档宽度无溢出；T2 只有内容列滚动、滚轮不串区；图格尺寸不随窗口变化
- [ ] 落实 `/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 49）：验收场景（实现） S03
