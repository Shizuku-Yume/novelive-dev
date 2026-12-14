# 48: W2 契约与恢复的离线闭环

**Effort:** v8-rebuild
**Blocked by:** 21, 22, 24, 26, 27, 28, 29
**Covers:** W2
**Files:** `tests/unit/v8/w2-loop.test.ts`, `tests/fixtures/v8-*/**`（录制）
**Read first:** `.workflow/specs/v8-rebuild.md` W2；`/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md`「验收场景」中验收列为 48 的各行
**Check:** `NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/w2-loop.test.ts` → 全绿，覆盖规格 W2 全部子项与 `/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md` 中验收列为 48 的每一行 (on base: fails：vitest 找不到 `tests/unit/v8/w2-loop.test.ts`)

- [ ] 录制回放从新建工程跑到首章发布，经过目录（含不参与改编）、插图筛选、画风与造型子项、编剧两轮、审稿、导演、出图与监修
- [ ] 竞合与断电：认领 / 写入 / 排队三点；原图重试与改画面同时提交；双作让槽与抢占、排队中停止、停止中批准、仅恢复会话、接续后再次重启
- [ ] 剧本应用的 `finish_old` / `restart_new`；用量按请求计数；导出清单逐字节；同包部分更新；应用级画风库独立运行
- [ ] 落实 `/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 49）：验收场景（复核） S27、S29、S30、S31、S32、S33、S34、S36、S37、S38、S39、S40、S42、S44、S46、S48
