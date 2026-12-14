# 01: 门禁基线棘轮与断环

**Effort:** v8-rebuild
**Task type:** refactor
**Blocked by:** None
**Covers:** W1
**Files:** `scripts/check-boundaries.mjs`, `scripts/boundaries-baseline.json`, `scripts/check-ui-components.mjs`, `packages/creator/src/{config,models,source-index,import/wizard,project/series}/**`（仅断环所需的导入调整）, `packages/creator/src/config/schema.ts`, `packages/ui/src/{shell/AppShell.tsx,features/crew/index.ts,pages/import/ImportPage.tsx,pages/welcome/**,pages/bible/**}`（仅断环）
**Read first:** `.workflow/specs/v8-rebuild.md`「一、总体分层」；`.workflow/research/v8-architecture-audit.md`「门禁与违规」；`.workflow/research/v8-plan-review.md` 阻断 3
**Check:** `NL_REPLAY=strict pnpm check && pnpm build && xvfb-run -a pnpm exec playwright test tests/e2e/agent-crew-w4-journey.spec.ts` → 全绿；`pnpm check:boundaries` 输出 creator 每个顶层目录的归层表、静态与动态依赖环清单、ui 跨页私引与类型环清单，以及与 `scripts/boundaries-baseline.json` 的对比；任何计数超过基线即失败 (on base: passes：`NL_REPLAY=strict pnpm check` 绿（lint 25 warnings），W4 journey 1 passed，见 `.workflow/evidence/v8-rebuild/base/`；新增门禁与测试尚不存在)
**Base commit:** 229a08a1fdeb431e8be8076ab99f2932755b4d39

- [x] creator 每个顶层目录（含 `bible`、`editor`、`project`、`share`、`usage`、`style-library`、`models`、`config`、`import`、`replay`、`source-index`、`events`、`host-runtime` 与根文件）在门禁里归入 infra / domain / agent-runtime / crew / app / contract 之一；新增未归层目录直接失败
- [x] 按规格「一」写入导入方向：contract 只导入自身分片、format 与校验库；domain 只导入 infra；同层跨能力只走 `index.ts`
- [x] 对 creator 与 ui 的导入图（含动态 `import()` 与类型边）做强连通分量检测；ui 的 `pages/*`、`shell/`、`components/` 与 `features/*` 同样受跨目录私引约束
- [x] 违规、依赖环、超 1500 行文件全部记入 `scripts/boundaries-baseline.json`，门禁只允许计数下降；本任务断开不需要提取代码就能断的环：`config ↔ models`（抽出纯模型目录）、`models/image/index ↔ render`（抽出错误定义）、`source-index → import/wizard/omitted-source` 动态环、`project/series/crew-seed → crew`、`config/schema` 反向重导出 contract、`AppShell ↔ features/crew`、设定集类型环、`import → welcome → settings` 跨页私引
- [x] `project ↔ editor/history/storage` 环留给 02（需要提取），基线中记录

## Progress

- Check before: on base 229a08a1 — `NL_REPLAY=strict pnpm check` 全绿（lint 25 warnings），W4 journey 1 passed（`.workflow/evidence/v8-rebuild/base/`）
- Check after: `NL_REPLAY=strict pnpm check && pnpm build && headless pnpm exec playwright test tests/e2e/agent-crew-w4-journey.spec.ts` 均以 `exit=0` 结束（126/126 测试文件、1673/1673 用例、W4 journey 1 passed；`pnpm check:boundaries` 输出全目录归层表、静态/动态/类型依赖环清单、ui 跨页私引清单及与 `scripts/boundaries-baseline.json` 对比，6 项硬规则计数均为 0，18 项跟踪计数与基线一致）；回执见 `.workflow/evidence/v8-rebuild/01/check.log`、`.workflow/evidence/v8-rebuild/01/suite.log`
- Review: pass (base 229a08a1fdeb431e8be8076ab99f2932755b4d39, reviewer oracle)
- 审查修订：第 1 轮补齐 creator 目录/根文件分开映射、嵌套 `agent-runtime/*` 出口、`ui-layer-dag`、三图独立 SCC 与严格单调环边棘轮、`--update-baseline` 禁回归；第 2 轮收紧 `src/` 下 `dist`/`out` 排除与生产代码禁引测试文件硬规则；第 3 轮无阻断项。
- 后续遗留：`project/index.ts ↔ editor/history/storage.ts` 类型边环已记录在 `scripts/boundaries-baseline.json`（30 文件全边 SCC），留给任务 02 拆解；基线中既有违规计数由后续任务逐项消解。
