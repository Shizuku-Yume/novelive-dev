# 17: 侧边栏 7 角色、会话列表与右侧画布视觉重做

**Effort:** agent-crew
**Blocked by:** 15
**Covers:** W3
**Files:** `packages/ui/src/shell/AppShell.*`, `packages/ui/src/features/crew/SessionRail.*`, `packages/ui/src/features/crew/canvases/**`, `packages/ui/src/features/shared-dossier/OutlineEditor.*`, `packages/ui/src/features/shared-dossier/IllustrationScreeningGrid.*`, `packages/ui/src/locales/**`（本任务用到的文案）
**Read first:** `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/audit-2026-12-11/design-review.md`（一.2/3/4、三.优先级 3 第 2 点、优先级 4 第 1/2 点）；`/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/audit-2026-12-11/audit-design-system.md`（会话轨、画布、AppShell 行）；基准 `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/baseline-0.2.0/production-real-*.png`、`/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/baseline-0.2.0/visual-workbench-real-*.png`、`/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/baseline-0.2.0/visual-workbench-character-real-*.png`
**Check:** `pnpm check:boundaries && pnpm typecheck && pnpm lint` 全绿且白名单不再含本任务文件；`pnpm build && NL_SHOTS_DIR=/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task17/shots xvfb-run -a pnpm exec playwright test -c playwright.parity.config.ts --grep "session-rail-chain|canvas-"` → 截图写入；`design-advisor` 以 `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/baseline-0.2.0` 为准复核，结论写 `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task17/design-review.md` 且无未结 blocking/major (on base: 复核为严重偏离，见 `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/audit-2026-12-11/design-review.md` 一.3/4)

- [x] wire `Drawer`（inline 模式）与门禁白名单 from 15
- [x] 侧边栏「制作」展开的 7 角色行：单层选中（不叠三层框）、行高 40px、空闲角色不写「空闲」副行；去掉当前作品行重复的设置图标；状态词只用 `空闲 / 制作中 / 已停止 / 待确认`
- [x] 会话列表：底色 `--surface-sunken`，选中项抬升为玻璃卡，运行中会话带细进度条；范围标签复用 `Chip`，「发起专项讨论」用标准 `Button`
- [ ] 画布改用 `Drawer` inline 模式（删手写 presence/keyframes），宽 `clamp(420px, 42%, 560px)`；画布里不再套带框的详情卡，主视觉/候选图宽幅单列或两列；插图选中态去掉 2px 黑框，改柔边 + `.nl-check-badge`（17 侧已交付 Drawer/宽度/套卡去除/插图选中态；残留的候选硬框 V2、字段灰底盒 V4、prop API C2 属任务 18 dossier 组件，见 Progress 未结项）
- [x] 画布页头不写说明性副标题、状态只出现一次；主次操作分清（底部一个主操作）
- [x] `OutlineEditor` 文本输入改用公共 `TextInput`；`IllustrationScreeningGrid` 缩略图/裁剪按钮改公共原语
- [x] 截图证据与复核结论放 `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task17/`

## Progress

**Base commit:** `d515bc15c9b1916fee4a9f017a1e31a065337037`

**Check after:** 以下回执均在最终改动（含不定态进度条与画布底栏文案修复）之后重新实跑并覆盖写入，均 exit=0：

- `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task17/check.log`：`pnpm check:boundaries && pnpm typecheck && pnpm lint`；`jq '[.[]|select(.task==17)]|length' scripts/design-guard-allowlist.json` 输出 `0`
- `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task17/parity.log`：`pnpm build` + headless `playwright test -c playwright.parity.config.ts --grep "session-rail|canvas-|crew-producer|library"`（11 用例），另 headless 跑 `agent-crew-onboarding-and-w3.spec.ts --grep '制片主线卡片'`（onboarding-exit=0）
- `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task17/suite.log`：`NL_REPLAY=strict pnpm check`（含 vitest 121 文件 / 1547 用例）+ `pnpm build` + headless `playwright test tests/e2e/agent-crew-*.spec.ts`（13 用例）
- 截图：`/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task17/shots/`（24 张 + index.md，含 `session-rail-running-reduced` 减弱动效退化态）
- 复核结论：`/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task17/design-review.md`

**Review:** oracle `Review` 复核全量 diff；design-advisor `Visual` 对照 0.2.0 基线截图复核三轮（base sha `d515bc15`，即复核时的 integration head）。第一轮 R1（选中玻璃卡水平错位 8px）已修；第二轮 P1（不定态进度条冒充满色满条）、L1（画布底栏与时间线确认卡同为「确认并继续」）已修；第三轮 G1（操作行占位留空洞）已修。终轮（F4）17 负责范围内无未结 blocking/major，剩余 minor 如下。

**未结项（均不属本任务可收口范围）：**

1. **依赖任务 18（dossier 组件）**：V2 候选选中态仍是 2px 实色硬框加「已选/候选」文字标签（`DossierAssetSection.module.css:91-94`、`DossierAssetSection.tsx:258,360`）；V4 字段值仍在灰底盒（`DossierDetail.module.css:113-139` `.proseBox`/`.kvItem`）；V3 资产操作需收拢为单个「调整 ▾」；C2 需要 `variant`/`showStatus`/`showScope`/`actions` 等显式 prop——画布目前经 `CrewCanvasDrawer.module.css:1-69` 用 `@value` 引入改写 18 组件内部样式作临时方案（含 `.nl-btn-primary` 降级与 G1/B1/G2 相关规则），18 交付后须删除这些覆盖。
2. **交给 16（含 21）**：X2 blocking——时间线展示发给模型的提示词原文与 NVS 片段，会话卡预览泄露 `art_paint`/`ch0001` 等内部 ID（P3，`runtime.ts:596-603`）；X1 major——确认卡实现术语、灰底字段框、双层顶栏；X3 major——链路条灰底加两行彩色徽标。
3. **交给 19**：X4 major——书库作品卡「待确认」重复两次且误用 error 红。
4. **task 20 顺带发现**：`canvas.confirm` 处理器（`packages/creator/src/agent-runtime/runtime.ts` ~3796-3880）忽略 `note` 字段，目录改名/裁切备注未持久化；e2e 只证明 note 已发出。
5. **17 负责的未结 minor**（修法见 design-review.md 各节）：P2 角色行计数歧义、T1 讨论主题占位文案在窄输入框截断、B1 bible 页头标签密度、S1 角色选中材质（判断）、S2 「待确认」同屏三处、R2 分组标题与卡内状态重复、R3 列表头与顶栏徽标重复、O3 目录标题常驻带框输入框（判断）、G2 浮起操作行悬停时可能盖住长文件名。缺失截图：悬停态、420px 最小宽、缩略图焦点态、已停止角色行。
