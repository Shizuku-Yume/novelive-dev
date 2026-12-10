# 03: 前端设计系统原语收口与 stylelint UI 红线守卫

**Effort:** agent-crew
**Task type:** refactor
**Blocked by:** 01
**Covers:** W1
**Delivers:** 收口后的 `packages/ui/src/styles/` 与 `packages/ui/src/components/` 公共原语（含侧抽屉、封装卡片、状态条、会话列表项、焦点定位芯片）与 `stylelint` 红线守卫规则
**Files:** `stylelint.config.*`, `packages/ui/src/styles/**`, `packages/ui/src/components/**`, `packages/ui/src/pages/**/*.module.css`, `tests/unit/ui-design-primitives.test.ts`
**Read first:** `DESIGN.md`, `.workflow/standards.md`（Code conventions）, `.workflow/specs/agent-crew.md`（How it is built 一）, `.workflow/research/agent-crew-prototype.html`
**Check:** `pnpm check:boundaries && pnpm typecheck && pnpm lint && pnpm vitest run tests/unit/ui-design-primitives.test.ts` → `stylelint` 红线守卫、类型检查与 UI 原语单测全绿 (on base: fails at `pnpm check:boundaries` and missing `tests/unit/ui-design-primitives.test.ts`; `pnpm lint` passes)

- [x] wire `scripts/check-boundaries.mjs` 边界门禁脚本 from 01
- [x] 盘点并收口 `packages/ui/src/styles/` 与 `packages/ui/src/components/`，统一 Tokens、同心圆角阶梯（20/16/12/10/6）、玻璃面板、`<ScrollArea>` / `<OverlayScrollbar>`、表单控件与弹窗样式，把现有页面中散落重复的卡片/标签/抽屉样式收拢回公共原语层
- [x] 补齐阶段 2 所需基础 UI 原语并导出在 `components/index.ts`：右侧滑出抽屉（`SideDrawer`）、封装信息/确认/动作卡片（`CrewCard`）、无圆点状态标签（`StatusTag`）、可折叠列表项与进度条、定位焦点芯片（`FocusChip`）、角色字徽（`RoleBadge`）
- [x] 强化 `stylelint` 规则并接入 `pnpm lint`：拦截页面样式中硬编码色值/非 Token 圆角、原生滚动条规则、细长 `radius-full` 文字胶囊、圆点状态指示与输入框实线聚焦描边，并补充 `tests/unit/ui-design-primitives.test.ts` 验证违规样式被阻断

## Progress

- Base commit: `5c73d74be38e93630b95092094b949a6948a5d57`
- Check after: `pnpm check:boundaries && pnpm typecheck && pnpm lint && pnpm vitest run tests/unit/ui-design-primitives.test.ts` 全部通过（证据：`.workflow/evidence/agent-crew/task03/check.log`；关联 UI 单测见 `.workflow/evidence/agent-crew/task03/related-tests.log`）
- Review: pass (base `5c73d74be38e93630b95092094b949a6948a5d57`, reviewer reviewer-t2)
