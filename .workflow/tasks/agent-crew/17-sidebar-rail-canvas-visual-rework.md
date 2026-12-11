# 17: 侧边栏 7 角色、会话列表与右侧画布视觉重做

**Effort:** agent-crew
**Blocked by:** 15
**Covers:** W3
**Files:** `packages/ui/src/shell/AppShell.*`, `packages/ui/src/features/crew/SessionRail.*`, `packages/ui/src/features/crew/canvases/**`, `packages/ui/src/features/shared-dossier/OutlineEditor.*`, `packages/ui/src/features/shared-dossier/IllustrationScreeningGrid.*`, `packages/ui/src/locales/**`（本任务用到的文案）
**Read first:** `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/audit-2026-12-11/design-review.md`（一.2/3/4、三.优先级 3 第 2 点、优先级 4 第 1/2 点）；`/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/audit-2026-12-11/audit-design-system.md`（会话轨、画布、AppShell 行）；基准 `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/baseline-0.2.0/production-real-*.png`、`/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/baseline-0.2.0/visual-workbench-real-*.png`、`/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/baseline-0.2.0/visual-workbench-character-real-*.png`
**Check:** `pnpm check:boundaries && pnpm typecheck && pnpm lint` 全绿且白名单不再含本任务文件；`pnpm build && NL_SHOTS_DIR=/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task17/shots xvfb-run -a pnpm exec playwright test -c playwright.parity.config.ts --grep "session-rail-chain|canvas-"` → 截图写入；`design-advisor` 以 `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/baseline-0.2.0` 为准复核，结论写 `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task17/design-review.md` 且无未结 blocking/major (on base: 复核为严重偏离，见 `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/audit-2026-12-11/design-review.md` 一.3/4)

- [ ] wire `Drawer`（inline 模式）与门禁白名单 from 15
- [ ] 侧边栏「制作」展开的 7 角色行：单层选中（不叠三层框）、行高 40px、空闲角色不写「空闲」副行；去掉当前作品行重复的设置图标；状态词只用 `空闲 / 制作中 / 已停止 / 待确认`
- [ ] 会话列表：底色 `--surface-sunken`，选中项抬升为玻璃卡，运行中会话带细进度条；范围标签复用 `Chip`，「发起专项讨论」用标准 `Button`
- [ ] 画布改用 `Drawer` inline 模式（删手写 presence/keyframes），宽 `clamp(420px, 42%, 560px)`；画布里不再套带框的详情卡，主视觉/候选图宽幅单列或两列；插图选中态去掉 2px 黑框，改柔边 + `.nl-check-badge`
- [ ] 画布页头不写说明性副标题、状态只出现一次；主次操作分清（底部一个主操作）
- [ ] `OutlineEditor` 文本输入改用公共 `TextInput`；`IllustrationScreeningGrid` 缩略图/裁剪按钮改公共原语
- [ ] 截图证据与复核结论放 `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task17/`
