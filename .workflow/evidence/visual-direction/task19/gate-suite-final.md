# Task 19 门控套件终验报告（修补提交后）

- **测试树：** `/home/shizuku/Project/Novelive-worktrees/vd-19`
- **测试提交（HEAD）：** `dbccfc53e4d43746306d6fd5680f77ae3e1a9d44`（`fix(ui): 对齐画风详情页头禁用提示并补齐测试与磁带文档`，基于 `visual-direction/integration` `6d5e89a3fadda29e15c35fb1207c4ee993788e2f`）
- **基线 commit：** `4aa1aea3`
- **日期：** 2026-12-07
- **日志保留：** `/tmp/vd-19/land/check.log`、`build.log`、`pw.log`、`iso-m3-controls.log`

---

## 命令与结果

### 1. `NL_REPLAY=strict pnpm check` — 退出码 `0`

```
$ pnpm typecheck && pnpm lint && pnpm test
$ tsc --noEmit
$ biome check && stylelint 'packages/ui/src/**/*.css'
...
Checked 1190 files in 449ms. No fixes applied.
Found 17 warnings.
Found 2 infos.
$ vitest run

 RUN  v5.1.1 /home/shizuku/Project/Novelive-worktrees/vd-19

 Test Files  201 passed (201)
      Tests  2537 passed | 2 skipped (2539)
   Start at  19:55:37
   Duration  306.76s (tests 81%, import 17%, transform 1%)
```

- `tsc --noEmit`、`biome check`、`stylelint` 均 0 error（仅既有 17 warnings / 2 infos）。
- `vitest run`：**201 文件全过，2537 passed / 2 skipped / 0 failed**（含 `tests/unit/ui-costume-empty-retry.test.ts` 新增的 1 条非空组永久失败用例）。

### 2. `pnpm build` — 退出码 `0`

```
$ pnpm --filter @novelive/desktop build
$ electron-vite build
vite v7.2.7 building ssr environment for production...
✓ 1759 modules transformed.
...
../../apps/desktop/out/renderer/assets/index-BR4_Fr63.js   5,778.20 kB
✓ built in 9.65s
```

### 3. `/home/shizuku/Project/Novelive-omp-artifacts/visual-direction-2026-12-06/headless npx playwright test` — 退出码 `1`

```
Running 128 tests using 8 workers
...
  1) tests/e2e/m3-controls.spec.ts:239:2 › M3 player controls › persistent slots, thumbnails, history and reread survive restart 

    Test timeout of 30000ms exceeded.

    Error Context: test-results/m3-controls-M3-player-cont-7bb85--and-reread-survive-restart/error-context.md

  1 failed
    tests/e2e/m3-controls.spec.ts:239:2 › M3 player controls › persistent slots, thumbnails, history and reread survive restart 
  3 skipped
  124 passed (3.5m)
```

- **124 passed / 1 failed / 3 skipped**，画风库（`style-library.spec.ts`）、主视觉封面（`main-visual-cover.spec.ts`）等所有 UI 变更相关用例全数通过。

---

## 失败分诊与隔离重跑（3 次）

命令：`/home/shizuku/Project/Novelive-omp-artifacts/visual-direction-2026-12-06/headless npx playwright test tests/e2e/m3-controls.spec.ts:239`

```
=== ISOLATED RUN 1 ===
Running 1 test using 1 worker
·
  1 passed (17.7s)
ISO1_EXIT=0
=== ISOLATED RUN 2 ===
Running 1 test using 1 worker
·
  1 passed (16.9s)
ISO2_EXIT=0
=== ISOLATED RUN 3 ===
Running 1 test using 1 worker
·
  1 passed (18.2s)
ISO3_EXIT=0
```

| 测试 | 全量跑结果 | 隔离重跑 1 | 隔离重跑 2 | 隔离重跑 3 | 基线 `4aa1aea3` 状态 | 分类 |
| --- | --- | --- | --- | --- | --- | --- |
| `tests/e2e/m3-controls.spec.ts:239` | FAIL（30000ms 超时） | **PASS**（17.7s，exit 0） | **PASS**（16.9s，exit 0） | **PASS**（18.2s，exit 0） | 既有环境 flake（`19-gate.md` 与 `followups.md` T14-09 已确认在 `4aa1aea3` 干净对照以同样 30s 超时失败） | **环境性** |

---

## 结论

- `NL_REPLAY=strict pnpm check`（exit 0）、`pnpm build`（exit 0）全绿。
- 全量 headless Playwright 124/125 通过，唯一失败 `m3-controls.spec.ts:239` 隔离重跑 3/3 全过且属于 `4aa1aea3` 既有的并行环境负载超时，非产品回归。满足任务 19 门禁落地条件。
