# 50: W3 三档亮暗视觉对照与动效

**Effort:** v8-rebuild
**Blocked by:** 47
**Covers:** W3
**Files:** `tests/e2e-v8/parity.spec.ts`, `/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/50/**`（截图、视频、对照页与截图对应表）, 发现问题时只修 kit 与对应 feature 的样式
**Read first:** `.workflow/specs/v8-rebuild.md` W3、「五」动效与无障碍；`/home/shizuku/Project/Novelive/.workflow/research/ux-v8-brief.md`「二、硬规则」「四、交付与自查」；`/home/shizuku/Project/Novelive/.workflow/research/ux-direction-v7.md` §1.3
**Check:** `pnpm build && NL_SHOTS_DIR=/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/50/shots xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/parity.spec.ts` → 全部屏三档 × 亮暗截图写入；对照页按 v8 原型截图名（`/home/shizuku/Project/Novelive/.workflow/research/../evidence/agent-crew/direction-2026-12-12/shots-v8/` 共 88 组）与实装、`/home/shizuku/Project/Novelive/.workflow/research/../evidence/agent-crew/baseline-0.2.0/` 三联并排，附截图对应表；正常与减弱动效两路视频写入；`design-advisor` 整体复核结论写 `/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/50/design-review.md`，无未结 blocking / major (on base: fails：parity spec 尚不存在)

- [ ] 逐张按 v8 brief 硬规则核对：无溢出、无巨图、无大片留白、1440 一屏、图格固定、只滚内容区、返回两种写法、无导航下拉与常驻搜索、会话面板不挤压
- [ ] 动效：列表进出、拖动让位、进度与卡态、右侧面板滑入、骨架；减弱动效统一生效；键盘焦点可见；下沉面小字 AA
- [ ] 正常与异常路径各一轮：零原始 JSON、零内部错误码、零原始推理与工具名
- [ ] 落实 `/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 49）：验收场景（复核） S02、S03、S04、S05
