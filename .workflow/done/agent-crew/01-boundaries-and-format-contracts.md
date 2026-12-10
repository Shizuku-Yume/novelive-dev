# 01: 仓库模块边界门禁与共享契约下沉

**Effort:** agent-crew
**Task type:** refactor
**Blocked by:** None
**Covers:** W1
**Delivers:** `scripts/check-boundaries.mjs` 边界门禁脚本；`@novelive/format` 共享播放节拍与存档快照契约导出
**Files:** `package.json`, `scripts/check-boundaries.mjs`, `packages/format/src/**`, `packages/player/src/contract/**`, `packages/creator/src/share/installed.ts`, `packages/creator/src/contract/player-progress.ts`, `tests/unit/repo-boundaries.test.ts`
**Read first:** `.workflow/specs/agent-crew.md`（How it is built 一、五）, `.workflow/standards.md`
**Check:** `pnpm check:boundaries && pnpm typecheck && pnpm lint && pnpm vitest run tests/unit/repo-boundaries.test.ts tests/unit/m1a-script.test.ts` → 边界脚本退出码 0、零 `../../../` 跨包偷引、`typecheck`/`lint` 与单测全绿 (on base: fails at `pnpm check:boundaries` — script not yet created; `pnpm typecheck`, `pnpm lint`, `tests/unit/m1a-script.test.ts` pass)

- [x] 新增 `scripts/check-boundaries.mjs` 并接入 `package.json` 的 `check:boundaries` 与 `check`，基于 TS/ESM import 扫描校验：① 包间单向依赖（`player` 零依赖 `creator`，`ui` 仅依赖 `@novelive/creator/contract`）；② 全仓禁止 `../../../` 跨包相对路径导入；③ `packages/creator/src` 新分层（`infra` → `domain` → `agent-runtime` → `crew` → `contract/app`）单向依赖与跨子域仅允许导入 `index.ts`；④ `packages/ui/src/features/*` 禁止跨 feature 深层私下导入；⑤ 契约 DTO 禁止暴露 `rawJson` / `rawPayload` 原始调试字段
- [x] 将共享的播放节拍（`toPlaybackBeats` 等）与存档快照契约类型下沉到 `@novelive/format` 公共导出，`packages/player`、`packages/creator/src/share/installed.ts` 与 `packages/creator/src/contract/player-progress.ts` 改为从 `@novelive/format` 导入，同步清理 `share/installed.ts` 对 `../synthesis/patch/read` 的越界依赖
- [x] 新增 `tests/unit/repo-boundaries.test.ts` 覆盖非法跨包导入、反向分层导入与 `rawJson` 契约字段被门禁拦截的断言

## Progress

- Base commit: `ec0c67e0f6001a2bcba11b980081b2c5ec2d4684`
- Check after: `pnpm check:boundaries && pnpm typecheck && pnpm lint && pnpm vitest run tests/unit/repo-boundaries.test.ts tests/unit/m1a-script.test.ts` 全部通过（证据：`.workflow/evidence/agent-crew/task01/check.log`；关联模块测试见 `.workflow/evidence/agent-crew/task01/related-tests.log`；桌面构建见 `.workflow/evidence/agent-crew/task01/desktop-build.log`）
- Review: pass (base `ec0c67e0f6001a2bcba11b980081b2c5ec2d4684`, reviewer s7-review-r2)
