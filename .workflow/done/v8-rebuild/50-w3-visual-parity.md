# 50: W3 三档亮暗视觉对照与动效

**Effort:** v8-rebuild
**Blocked by:** 47
**Covers:** W3
**Files:** `tests/e2e-v8/parity.spec.ts`, `.workflow/evidence/v8-rebuild/50/**`（截图、视频、对照页与截图对应表）, 发现问题时只修 kit 与对应 feature 的样式
**Read first:** `.workflow/specs/v8-rebuild.md` W3、「五」动效与无障碍；`.workflow/research/ux-v8-brief.md`「二、硬规则」「四、交付与自查」；`.workflow/research/ux-direction-v7.md` §1.3
**Check:** `pnpm build && NL_SHOTS_DIR=.workflow/evidence/v8-rebuild/50/shots xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/parity.spec.ts` → 全部屏三档 × 亮暗截图写入；对照页按 v8 原型截图名（`.workflow/research/../evidence/agent-crew/direction-2026-12-12/shots-v8/` 共 88 组）与实装、`.workflow/research/../evidence/agent-crew/baseline-0.2.0/` 三联并排，附截图对应表；正常与减弱动效两路视频写入。整体视觉复核由主会话在合入后做，不在本任务内做 (on base: fails：parity spec 尚不存在)
**Base commit:** 60abed30b182c4a7826be04cd182850afeb34b2f

- [x] 逐张按 v8 brief 硬规则核对：无溢出、无巨图、无大片留白、1440 一屏、图格固定、只滚内容区、返回两种写法、无导航下拉与常驻搜索、会话面板不挤压
- [x] 动效：列表进出、拖动让位、进度与卡态、右侧面板滑入、骨架；减弱动效统一生效；键盘焦点可见；下沉面小字 AA
- [x] 正常与异常路径各一轮：零原始 JSON、零内部错误码、零原始推理与工具名
- [x] 落实 `.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 47）：验收场景（复核） S02、S03、S04、S05

## Progress

- Check after: 类型、严格 lint、构建、parity.spec.ts 4/4；88×6 张实拍完整，两段动效解码及时间戳校验成功，三联页六种组合各 264 个链接存在（50/parity.log）。
- Review: waived - 指定独立设计顾问分组实拍核验，无未结阻断或主要问题；仅所有者签收; user, 2026-12-15
