# 16: 制作对话页视觉重做（细栏、链路条、时间线、卡片、输入框）

**Effort:** agent-crew
**Blocked by:** 15, 21
**Covers:** W3
**Files:** `packages/ui/src/features/crew/CrewPage.*`, `CrewTopBar.*`, `SessionChainBar.*`, `SessionTimeline.*`, `CrewComposer.*`, `crew-helpers.ts`, `packages/ui/src/components/Toast.*`, `packages/ui/src/locales/**`（本任务用到的文案）
**Read first:** `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/audit-2026-12-11/design-review.md`（一.1、三.优先级 1）；`/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/audit-2026-12-11/audit-design-system.md`（制作工作台各行）；对照基准 `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/baseline-0.2.0/production-real-{light,dark}.png`、`/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/baseline-0.2.0/agent-panel-{light,dark}.png`；`DESIGN.md`（版面与交互、排版、文案原则）
**Check:** `pnpm check:boundaries && pnpm typecheck && pnpm lint` 全绿且 `scripts/design-guard-allowlist.json` 不再含本任务文件；`pnpm build && NL_SHOTS_DIR=/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task16/shots xvfb-run -a pnpm exec playwright test -c playwright.parity.config.ts --grep "crew-producer|crew-writer|crew-painter|session-rail-chain"` → 截图写入；再让 `design-advisor` 以 `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/baseline-0.2.0` 为准逐张复核，复核结论写 `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task16/design-review.md` 且无未结 blocking/major (on base: 复核结论为严重偏离，见 `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/audit-2026-12-11/design-review.md` 一.1)

- [ ] wire `Drawer`、`CrewCard`、`formatTime` 与门禁白名单 from 15
- [ ] wire 流程派发说明的创作者摘要字段 from 21（时间线把调度器派给角色的指令渲染成一张安静的「流程派发」卡，只显示摘要，不显示发给模型的原文与工具名）
- [ ] 工作台细栏与 0.2.0 页头同高；左区用标准 `Button`（删手写 `.railToggle`/`.crumb`）；右区只有一个主操作（开始/继续 或 停止），「作品设置与导出」收进更多菜单
- [ ] 链路条降为透明单行：制片页画布入口用 ghost 按钮；角色页去掉彩色方格字徽，改文字步骤 `编剧 › 审稿 › 导演`，本章素材收成一个 `Dropdown`
- [ ] 时间线：同一角色连续消息只在首条显示字徽与名字；时间用 `formatTime`（中文界面不出现 AM/PM），悬停显示；连续同步提示合并成一行；确认卡文案去掉「工作流步骤表 / 流程调度器 / 门禁」一类实现词
- [ ] 思考过程不展示模型原文推理，只显示「思考了 N 秒」
- [ ] 输入框：常态 36px 单行、自适应到 168px、右上角放大/收起按钮；插话模式切换用 `Tabs`，定位与贴图收进输入框底行
- [ ] 修叠加：「已继续制作」浮条不再压在输入框上；Toast 避让底部输入框
- [ ] 截图证据与复核结论放 `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task16/`
