# 02: 后端保留基建边界整理与全局 7 角色配置收敛

**Effort:** agent-crew
**Task type:** refactor
**Blocked by:** 01
**Delivers:** `packages/creator/src/infra/import/parsers/` 纯解析出口；收敛后的 7 角色全局 `config` 模型绑定与全局编剧默认配置
**Files:** `packages/creator/src/config/**`, `packages/creator/src/import/**`, `packages/creator/src/models/**`, `packages/creator/src/usage/**`, `packages/creator/src/replay/**`, `packages/creator/src/source-index/**`, `packages/creator/src/share/**`, `packages/creator/src/style-library/**`, `tests/unit/m0-config.test.ts`, `tests/unit/m1b-import-wizard.test.ts`
**Read first:** `.workflow/specs/agent-crew.md`（How it is built 一、二）, `.workflow/decisions.md`（2026-12-10 全局设置 7 角色模型收敛）
**Check:** `pnpm check:boundaries && pnpm typecheck && pnpm lint && pnpm vitest run tests/unit/m0-config.test.ts tests/unit/m1b-import-wizard.test.ts tests/unit/m4-import-wizard.test.ts` → 边界门禁、类型、lint 与配置/导入测试全绿 (on base: fails at `pnpm check:boundaries`; `m0-config.test.ts` and `m1b-import-wizard.test.ts` pass)

- [x] wire `scripts/check-boundaries.mjs` 边界门禁脚本 from 01
- [x] 将 `import/` 拆为纯无状态 `infra/import/parsers/`（TXT / EPUB / Markdown / DOCX / PDF 原文与插图提取，零 `project`/`agent` 依赖）与 `import/bootstrap/`（新建工程装配）；整理 `config/`、`models/`、`usage/`、`replay/`、`source-index/`、`share/` 的 `index.ts` 最小导出出口并拆分过胖文件，不重写已稳定业务逻辑
- [x] 将 `packages/creator/src/config/schema.ts` 中的旧 10 个内部角色槽收敛为同名 7 制作组角色（`producer` / `archivist` / `writer` / `reviewer` / `director` / `painter` / `art_supervisor`，画师下留可选 `painterVariant` 差分快速模型子项），并实现确定性槽位回退链（`fast`/`writing` 未配默认继承 `main`、`art_supervisor` 优先 `visual` 否则检测 `main` 视觉能力）
- [x] 将旧 `writerSettings.presets` 收口为全局编剧默认配置（默认规则模板、采样参数、输出替换规则）并同步更新受影响的单元测试，保证现有应用构建全绿

## Progress

- Base commit: `5c73d74be38e93630b95092094b949a6948a5d57`（已合并 `agent-crew/integration` `5eee6a6db8ec66633261b147d37b6449f9a5bb0b`）
- Check after: `pnpm check:boundaries && pnpm typecheck && pnpm lint && pnpm vitest run tests/unit/m0-config.test.ts tests/unit/m1b-import-wizard.test.ts tests/unit/m4-import-wizard.test.ts` 全部通过（证据：`.workflow/evidence/agent-crew/task02/check-task02.txt`；36 文件 800 用例宽范围单测见 `.workflow/evidence/agent-crew/task02/check-unit-broad.txt`；四语言目录齐备校验见 `.workflow/evidence/agent-crew/task02/check-locales.txt`）
- Review: pass (base `5eee6a6db8ec66633261b147d37b6449f9a5bb0b`, reviewer reviewer-02-r2)
