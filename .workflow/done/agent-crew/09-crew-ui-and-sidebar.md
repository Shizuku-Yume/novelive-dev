# 09: `features/crew/` 制作组新界面与侧边栏 v3 骨架

**Effort:** agent-crew
**Blocked by:** 08
**Covers:** W3
**Delivers:** `packages/ui/src/features/crew/` 制作组工作区与更新后的侧边栏/书库/作品设置抽屉
**Files:** `packages/ui/src/shell/**`, `packages/ui/src/features/crew/**`, `packages/ui/src/pages/library/**`, `packages/ui/src/main.tsx`, `tests/e2e/agent-crew-ui.spec.ts`
**Read first:** `.workflow/specs/agent-crew.md`（What it does 1/2、How it is built 一）, `DESIGN.md`, `.workflow/research/agent-crew-prototype.html`（v3）
**Check:** `pnpm check:boundaries && pnpm typecheck && pnpm lint && pnpm test:e2e -- tests/e2e/agent-crew-ui.spec.ts` → Electron 下亮/暗双主题渲染与侧栏展开、Session 切换、热插话、链路条、作品设置/书库状态 E2E 全绿 (on base: fails — `tests/e2e/agent-crew-ui.spec.ts` not yet created)

- [x] wire `@novelive/creator/contract` v2 契约与 `packages/creator/src/app/runtime.ts` 命令路由；重映射后的桌面通知深链与 7 角色全局设置页 from 08
- [x] wire 收口后的 `packages/ui/src/styles/` 与 `packages/ui/src/components/` 公共原语（含侧抽屉、封装卡片、状态条、会话列表项、焦点定位芯片）与 `stylelint` 红线守卫规则 from 03
- [x] 开写界面前将 `DESIGN.md` 与原型 v3 交给 `design-advisor` 审阅视觉细节并按建议落地，全界面仅复用 P0 原语与 `<ScrollArea>` / `<OverlayScrollbar>`
- [x] 更新 `shell/` 侧边栏：保留全局四项（书库 / 画风库 / 用量 / 设置）与当前作品四项（游玩 / 编辑 / 设定集 / **制作**），「制作」放最后支持展开/收起显示 7 角色实时状态，点击任意角色进入其会话工作区；底部全局制作槽状态条支持直达占槽/待确认作品
- [x] 实现 `features/crew/` 核心工作区：50px 顶栏（左上角「会话」按钮含计数、当前角色与会话名、作品总进度、规则与模型、作品设置与导出、不经模型的硬「停止 / 继续」）、按各角色自然领域对象分组的可折叠 Session 列表（进行中/待处理/已完成 + 进度条 + 带范围标签的专项讨论）、流式封装卡片、Focus 定位芯片（含 `@` 快捷选择）与热插话输入框、同章跨角色链路条、右侧成员规则/模型抽屉、作品设置与导出抽屉
- [x] 对齐书库卡片状态（`制作中 / 待确认 / 排队中 / 已暂停 / 需要处理 / 已完成`）与点击落点（有已发布章进游玩、无则进制作），并编写 `tests/e2e/agent-crew-ui.spec.ts` 覆盖亮/暗双主题交互

## Progress

- Base commit: `190f236b0502812decb1f34f8704ac81281e83be`
- Design review: `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task09/design-notes.md`
- Check after:
  - `pnpm check:boundaries && pnpm typecheck && pnpm lint && pnpm build` → exit 0（证据：`/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task09/check.log`）
  - `pnpm vitest run tests/unit/m5-locales.test.ts tests/unit/repo-boundaries.test.ts tests/unit/ui-work-nav.test.ts tests/unit/ui-library-queue-state.test.ts tests/unit/ui-snapshot-store.test.ts tests/unit/ui-design-primitives.test.ts tests/unit/agent-crew-contract.test.ts tests/unit/creator-contract.test.ts` → exit 0（194/194 用例通过）；`/home/shizuku/Project/Novelive-omp-artifacts/agent-crew-2026-12-10/headless npx playwright test tests/e2e/agent-crew-ui.spec.ts` → exit 0（1 passed，亮/暗双主题 E2E 全绿；证据：`/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task09/regression.log`）
  - 亮/暗双主题截图证据：`/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task09/`（`crew-dark.png`、`crew-member-drawer-light.png`、`crew-producer-light.png`、`crew-work-settings-light.png`、`crew-writer-rail-chain-light.png`、`library-light.png`）
- Review: pass (base `190f236b0502812decb1f34f8704ac81281e83be`, reviewer reviewer-09-r2)；首轮独立只读 review（reviewer-09）指出书库残留「确认点 2」标签与 CrewPage 跨角色切换异步竞态，修复补测并刷新证据后经 reviewer-09-r2 复审 PASS。
