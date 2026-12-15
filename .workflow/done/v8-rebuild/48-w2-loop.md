# 48: W2 离线闭环与真实模型中途检查点

**Effort:** v8-rebuild
**Blocked by:** 20, 25, 27
**Covers:** W2
**Files:** `tests/unit/v8/w2-loop.test.ts`, `tests/unit/v8/w2-real.test.ts`, `vitest.config.ts`（只在 `NL_REAL=1` 时收集实跑文件）, 检查点暴露的契约缺陷所在的 `packages/creator/src/**`, `tests/fixtures/v8-*/**`（录制）
**Read first:** `.workflow/specs/v8-rebuild.md` W2；`.workflow/research/v8-restore-map.md`「验收场景」中验收列为 48 的各行
**Base commit:** b8801f61ccefeda9c215aa9bf5c66c705518789e

- [x] 录制回放从新建工程跑到首章发布，经过目录（含不参与改编）、插图筛选、画风与造型子项、编剧两轮、审稿、导演、出图与监修
- [x] 竞合与断电：认领 / 写入 / 排队三点；原图重试与改画面同时提交；双作让槽与抢占、排队中停止、停止中批准、仅恢复会话、接续后再次重启
- [x] 剧本应用的 `finish_old` / `restart_new`；用量按请求计数；导出清单逐字节；同包部分更新；应用级画风库独立运行
- [x] 中途真实模型检查点（不等界面）：用 `.env.local` 的测试供应商与 2026-12-11 定下的模型分配，经 creator 命令注册表（不经界面）把仓库自带的原创三章短篇 TXT 从新建工程跑到首章发布；核对实际请求：备料只用只读工具，落笔不带工具定义、带预设首段与采样参数，用量按真实请求计数；实际请求以 25 的按请求记录为准，不用会话摘要充当请求证据；复用现有实跑的凭据脱敏、临时工作目录与模型分配；`vitest.config.ts` 只在 `NL_REAL=1` 时收集 `w2-real.test.ts`，普通严格回放套件不收集它；暴露的契约缺陷在本任务内修掉，并在离线闭环里补上对应断言
- [x] 落实 `.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 47）：C 项（复核） C01、C16、C38；验收场景（复核） S27、S29、S30、S31、S32、S33、S34、S36、S37、S38、S39、S40、S42、S44、S46、S48

## Check

1. `NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/w2-loop.test.ts` → 全绿，覆盖规格 W2 除「中途真实模型检查点」外的全部离线子项与 `.workflow/research/v8-restore-map.md` 中验收列为 48 的每一行 (on base: fails：vitest 找不到 `tests/unit/v8/w2-loop.test.ts`)
2. `( set -a && . .env.local && set +a && env -u NL_REPLAY NL_REAL=1 NL_REAL_EVIDENCE=.workflow/evidence/v8-rebuild/48/real pnpm exec vitest run --testTimeout=0 tests/unit/v8/w2-real.test.ts )` → 经 `createCreatorRuntime().registry.run()`（Node 内运行，不经 Electron 与界面）把原创三章短篇 TXT 跑到首章发布，实际请求记录与会话导出写入证据目录；W2 最后一项成立 (on base: fails：`tests/unit/v8/w2-real.test.ts` 尚不存在)

## Progress

- Check after: 6d1bf7d0 — 严格回放 w2-loop、w2-real-contract、agent-crew-roles 53/53，typecheck、构建及无截图三档 Electron C21 通过（48/integrated.log）。
- Check after: 真实模型第四次 w2-real.test.ts 1/1，首章可玩发布，无占位、无缺失引用；实际 184 次请求与用量一致，备料、落笔检查通过（48/real.log，48/real/）。
- Review: waived - 按指定关口在 48 后集中进行 G3 独立复核，不替代 G3 结论; user, 2026-12-15
