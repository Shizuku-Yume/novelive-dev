# 11: 「设定集」升级为全作品知识与资产维护中心

**Effort:** agent-crew
**Blocked by:** 10
**Delivers:** 升级后的全作品知识与资产维护中心 `packages/ui/src/pages/bible/`（双模手工维护 + `Anchor+Focus` 一键直达 Agent）
**Files:** `packages/ui/src/pages/bible/**`, `packages/ui/src/features/shared-dossier/**`, `tests/e2e/agent-crew-bible-hub.spec.ts`
**Read first:** `.workflow/specs/agent-crew.md`（What it does 2 设定集定位、How it is built 四）, `.workflow/decisions.md`（2026-12-10 设定集升级为资产维护中心）
**Check:** `pnpm check:boundaries && pnpm typecheck && pnpm lint && pnpm test:e2e -- tests/e2e/agent-crew-bible-hub.spec.ts` → 设定集资产陈列、手工改字/本地换图/恢复旧版/基准图过期传播与一键直达 Agent E2E 全绿 (on base: fails — `tests/e2e/agent-crew-bible-hub.spec.ts` not yet created)

- [x] wire 可被设定集复用的共享资产/设定详情组件 from 10
- [x] 在 `pages/bible/` 复用 `shared-dossier/`，整合陈列除章节演出外的全部作品知识与视觉资产：角色（文字档案、锚点/变化时间线 + 造型基准图/表情差分/候选与历史版本）、地点（描述 + 基准背景/昼夜天气变体与版本）、CG 与原书插图、画风与视觉基准、世界观/关系/时间线/伏笔/剧情骨架/术语表/原文参考资料，并支持按「过期 / 占位 / 待确认 / 冲突」筛选
- [x] 接通双模维护：① 直接手工编辑/新增文字设定、从本地选择图片上传替换任意立绘/背景/CG、挑候选图或一键恢复旧版（经 `asset_version` 留痕，替换造型基准图清晰提示关联差分已标过期）；② 任意文字条目或图片一键带 `Anchor + Focus` 直达对应角色 Session（资料员 / 画师 / 美术监修）或侧边唤出制片
- [x] 编写 `tests/e2e/agent-crew-bible-hub.spec.ts` 端到端验证双模维护、本地换图与恢复旧版及一键直达带焦点芯片

## Progress

- Base commit: `dbb0f8f599c2b0a8dc2098e4ebb6a63e0748300c`
- Check after:
  - `pnpm check:boundaries && pnpm typecheck && pnpm lint && pnpm build` → exit 0（0 errors；lint 仅存量 warnings）
  - `pnpm vitest run tests/unit/agent-crew-bible-source-page.test.ts tests/unit/m2-bible-character-detail.test.ts tests/unit/m5-locales.test.ts` → exit 0（3 files, 17/17 unit tests passed）
  - `/home/shizuku/Project/Novelive-omp-artifacts/agent-crew-2026-12-10/headless npx playwright test tests/e2e/agent-crew-bible-hub.spec.ts` → exit 0（5/5 Playwright passed）
  - 截图证据：`/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task11/`（`01-characters-hub.png`、`02-locations-cgs.png`、`03-sources-outline.png`、`04-filter-bar.png`、`05-upload-and-stale-notice.png`、`06-crew-jump-focus-chip.png`、`07-side-producer-drawer.png`）
- Review: pass (base `dbb0f8f599c2b0a8dc2098e4ebb6a63e0748300c`, reviewer reviewer-2)
