# 10: 前段对话化卡片与画布、新建直进及删除旧制作页面

**Effort:** agent-crew
**Blocked by:** 09
**Covers:** W3
**Delivers:** 可被设定集复用的共享资产/设定详情组件；新建项目未配模型引导与选原文直进制作流程；W3 界面保真度与零原始 JSON 验收
**Files:** `packages/ui/src/features/crew/**`, `packages/ui/src/features/shared-dossier/**`, `packages/ui/src/pages/import/**`, `packages/ui/src/pages/welcome/**`, `packages/ui/src/pages/production/**`, `packages/ui/src/pages/visual/**`, `packages/ui/src/pages/confirm/**`, `packages/ui/src/pages/runs/**`, `packages/ui/src/panels/agent/**`, `tests/e2e/agent-crew-onboarding-and-w3.spec.ts`
**Read first:** `.workflow/specs/agent-crew.md`（What it does 2、W3）, `.workflow/research/agent-crew-prototype.html`（v3）, `DESIGN.md`
**Check:** `pnpm check:boundaries && pnpm typecheck && pnpm lint && pnpm test:e2e -- tests/e2e/agent-crew-onboarding-and-w3.spec.ts` → 亮/暗双主题对照原型 v3 与 `DESIGN.md` 过检、新建直进与正常/报错路径零原始 JSON（W3）全绿 (on base: fails — `tests/e2e/agent-crew-onboarding-and-w3.spec.ts` not yet created)

- [x] wire `packages/ui/src/features/crew/` 制作组工作区与更新后的侧边栏/书库/作品设置抽屉 from 09
- [x] 保留「新建项目 / 选原文」入口并接入模型预检（`/welcome` 跳过配模型时展示清晰引导卡直达「设置 → 模型」），选完本地原文后直接建工程并跳转该作品的「制作」界面
- [x] 在制片主线与右侧滑出画布中实现前段全对话化流程：章节目录核对、插图筛选确认、改编方向、全书读取汇报、画风选择与第一章主要角色定稿（口头定稿与点击按钮等效，支持一键撤销与确认卡），并将角色/地点/画风/插图详情抽离为共享组件（`features/shared-dossier/`）供设定集页直接复用
- [x] 彻底删除旧制作面板（`pages/production/`）、独立视觉工作台（`pages/visual/`）、第一章确认页（`pages/confirm/`）、旧运行记录页（`pages/runs/`）与旧对话面板（`panels/agent/`），编写 `tests/e2e/agent-crew-onboarding-and-w3.spec.ts` 覆盖亮/暗双主题对照原型 v3、`DESIGN.md` 滚动条/圆角红线与生图失败/模型卡死报错零原始 JSON（W3）

## Progress

- Base commit: `600c82efcf8f48d0c3b9a9593978a7a2bcbb8cf2`
- Check after:
  - `pnpm check:boundaries && pnpm typecheck && pnpm lint && pnpm build` → exit 0（0 errors；证据：`/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task10/checks.log`）
  - `pnpm exec vitest run tests/unit/m5-locales.test.ts tests/unit/repo-boundaries.test.ts tests/unit/ui-base64.test.ts tests/unit/ui-elapsed-time.test.ts tests/unit/m1b-import-wizard.test.ts tests/unit/m1b-production-contract.test.ts tests/unit/m2-release-sessions.test.ts tests/unit/vd16-work-cover-ui.test.ts tests/unit/ui-shell-context.test.ts tests/unit/ui-snapshot-store.test.ts` → exit 0（10 files, 110/110 unit tests passed；证据：`/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task10/checks.log`）
  - `/home/shizuku/Project/Novelive-omp-artifacts/agent-crew-2026-12-10/headless npx playwright test tests/e2e/agent-crew-onboarding-and-w3.spec.ts tests/e2e/agent-crew-ui.spec.ts` → exit 0（6/6 Playwright passed，亮/暗双主题 E2E 全绿；证据：`/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task10/checks.log`）
  - 亮/暗双主题截图证据：`/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task10/`（`01-import-model-guard-light.png`、`02-crew-canvas-outline-light.png`、`03-crew-canvas-visual-light.png`、`04-crew-producer-light.png`、`05-crew-producer-dark.png`、`06-crew-rail-and-chain-light.png`、`07-crew-rail-and-canvas-dark.png`、`08-crew-error-cards-light.png`、`09-crew-error-cards-dark.png`）
- Review: pass (base `600c82efcf8f48d0c3b9a9593978a7a2bcbb8cf2`, reviewer code-reviewer-v2, visual design-advisor-v3)
