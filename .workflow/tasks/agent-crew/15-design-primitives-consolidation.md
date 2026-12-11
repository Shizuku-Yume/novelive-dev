# 15: 设计原语真正收口（以 0.2.0 为准）与样式门禁加强

**Effort:** agent-crew
**Task type:** refactor
**Blocked by:** 14
**Covers:** W1, W3
**Delivers:** 唯一抽屉原语 `Drawer`（overlay / inline 两种模式，同一套壳、前缘圆角与阴影）；建立在 `Card` 材质上的 `CrewCard`；按界面语言格式化的 24 小时制时间工具；加强后的 stylelint 与组件门禁，以及只减不增的违规白名单 `scripts/design-guard-allowlist.json`
**Files:** `packages/ui/src/components/**`, `packages/ui/src/styles/**`, `scripts/stylelint-design-guard.mjs`, `scripts/check-boundaries.mjs`（或新增 `scripts/check-ui-components.mjs`）, `scripts/design-guard-allowlist.json`, `stylelint.config.mjs`, `tests/unit/ui-design-primitives.test.ts`, 以及为编译通过必须改的调用点（只改 import 与 props，不改页面视觉）
**Read first:** `DESIGN.md` 全文；`/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/audit-2026-12-11/design-review.md`（二、跨界面根因；三、优先级 3/4 中原语部分）；`/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/audit-2026-12-11/audit-design-system.md`（Task 03 六个公共组件、样式门禁实测）；0.2.0 的 `packages/ui/src/components/Card.tsx`、`Extended.tsx`（`Drawer`）、`styles/base.css`（玻璃三件套、`.headline`、`.label-caps`、`.prose`、`.hover-row`）
**Check:** `pnpm check:boundaries && pnpm typecheck && pnpm lint && pnpm vitest run tests/unit/ui-design-primitives.test.ts` → 全绿且 lint 零 warning 新增；测试覆盖审计里漏检的样本（`background:red`、`box-shadow:…black`、`.field:focus-visible` 实线 outline、`font-weight:600`、非 Token 的裸 px 间距/字号、`features/`/`pages/` 里的原生 `<button>`/`<input>`/`<select>`/`<textarea>`、JSX inline `style` 写间距）全部被拦，白名单内的现存文件放行；外加 `pnpm build && NL_SHOTS_DIR=/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task15/shots xvfb-run -a pnpm exec playwright test -c playwright.parity.config.ts --grep "crew-producer|library"` 截图确认原语替换后书库不回退 (on base: 单测 14/14 通过，但上述漏检样本全部放行)

- [ ] 合并 `SideDrawer` 进 `Extended.tsx` 的 `Drawer`：一套 presence/scrim/Escape/标题/`ScrollArea`，overlay 与 inline 两种模式都带 `--radius-shell` 前缘与 `--shadow-overlay`；删除 `SideDrawer` 并迁移全部调用点
- [ ] `CrewCard` 改用 `Card` 的材质（`--glass-border` + `--shadow-glass` + `--radius-card` + 24px 内边距，标题 16/700、正文 14/1.7）；confirm/error 不整卡染色，只用左侧语义色条 + 图标 + `StatusTag`（取 `--color-on-*-container`）；卡内主按钮用默认高度 `Button`
- [ ] `FocusChip`、`SessionListItem`、`StatusTag` 与旧 `Chip`/`StatusPill` 合并样式基础，不再各维护一份；`SessionListItem` 行高不低于 52px，选中用 `SlidingIndicator`
- [ ] `RoleBadge`：去掉激活外扩描边与 `data-muted` 的透明度/去饱和；亮色 `--role-*` 前景对比度都 ≥ 4.5:1（在 tokens 里调，暗色同样核对）
- [ ] 全 `packages/ui` 清掉 `font-weight: 600`（小标签/控件 500，标题 700）；`ProgressBar` 改 `transform: scaleX`；亮色 `--surface-sunken` 上的辅助文字用 `--color-on-surface-variant`
- [ ] 新增 `formatTime(locale)` 工具，按界面语言 24 小时制，供会话时间线使用
- [ ] 门禁加强：上面 Check 列出的每一类样本都有单测；`features/**`、`pages/**`、`shell/**` 禁止原生交互控件（隐藏的 `type="file"` 除外）与 inline `style` 写间距/颜色；当前仍违规的文件逐个列入 `scripts/design-guard-allowlist.json`（写明归属任务 16/17/18/19），门禁拒绝白名单之外的新增违规，也拒绝白名单里已经干净的条目（强制及时删除）
