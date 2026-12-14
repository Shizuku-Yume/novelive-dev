# Task 19 门控套件证据

- 测试树:`/home/shizuku/Project/Novelive-worktrees/vd-19`(`git merge-base --is-ancestor visual-direction/integration HEAD` 成立)
- SHA:`6d5e89a3fadda29e15c35fb1207c4ee993788e2f`(HEAD == `visual-direction/integration`)
- 基线 commit:`4aa1aea3`
- 日期:2026-12-07
- 完整日志:`/tmp/vd-19/suite/run1.txt`(分支)、`/tmp/vd-19/suite/baseline-run.txt`(基线)、`/tmp/vd-19/suite/iso-runs.txt`(隔离重跑)

## 命令与结果

### 1. `NL_REPLAY=strict pnpm check`(含 typecheck + lint + vitest run) — 退出码 0

```
$ pnpm typecheck && pnpm lint && pnpm test
$ tsc --noEmit
$ biome check && stylelint 'packages/ui/src/**/*.css'
...
 Test Files  201 passed (201)
      Tests  2536 passed | 2 skipped (2538)
   Start at  19:03:46
   Duration  260.36s (tests 81%, import 17%, transform 2%)
```

vitest 单元/集成:**201 文件全过,2536 passed / 2 skipped / 0 failed**。已知 flake 文件 `tests/unit/m1b-art.test.ts`、`tests/unit/agent-workflows.test.ts` 本轮未超时,无需重跑。lint 报 17 warnings / 2 infos(如 `useTemplate`、`useLiteralKeys` 等 FIXABLE 风格提示),biome 退出码仍为 0。

### 2. `pnpm build` — 退出码 0

```
$ pnpm --filter @novelive/desktop build
$ electron-vite build
vite v7.2.7 building ssr environment for production...
...
../../apps/desktop/out/renderer/assets/index-CK7xa1z1.js   5,777.91 kB
✓ built in 6.71s
```

### 3. `headless npx playwright test`(全量 e2e) — 退出码 1

```
  1 failed
    tests/e2e/m4-single-instance.spec.ts:152:1 › M4 package open while deep in the app surfaces as an actionable toast, never a hard navigation 
  3 skipped
  124 passed (3.0m)
```

**124 passed / 1 failed / 3 skipped**。

失败详情(真实输出摘录):

```
  1) tests/e2e/m4-single-instance.spec.ts:152:1 › M4 package open while deep in the app surfaces as an actionable toast, never a hard navigation 

    Error: no window manager ever registered on :4 (_NET_SUPPORTING_WM_CHECK absent after 10s)

       at support/window-manager.ts:63

      61 | 				await observedExit.catch(() => {})
      62 | 			}
    > 63 | 			throw new Error(
         | 			      ^
      64 | 				`no window manager ever registered on ${display} ` +
      65 | 					'(_NET_SUPPORTING_WM_CHECK absent after 10s)',
```

注意:错误不是产品断言失败,而是测试基建 `tests/e2e/support/window-manager.ts` 在私有 Xvfb 显示上等待窗口管理器注册超时。

## 失败分类表

| 测试 | 全量跑结果 | 隔离重跑 1 | 隔离重跑 2 | 隔离重跑 3 | 基线 4aa1aea3 结果 | 分类 |
|---|---|---|---|---|---|---|
| `tests/e2e/m4-single-instance.spec.ts:152` | FAIL(no window manager on :4) | **PASS** (2.7s) | **PASS** (2.7s) | **PASS** (2.7s) | **FAIL,同样错误**(no window manager on :7) | **环境性** |

### 隔离重跑输出(分支树,`headless npx playwright test tests/e2e/m4-single-instance.spec.ts:152`,3 次)

```
=== ISOLATED RUN 1 ===
  1 passed (2.7s)
ISO1_EXIT=0
=== ISOLATED RUN 2 ===
  1 passed (2.7s)
ISO2_EXIT=0
=== ISOLATED RUN 3 ===
  1 passed (2.7s)
ISO3_EXIT=0
```

### 基线对比(`git clone` 至 `/tmp/vd-19/suite/baseline`,checkout `4aa1aea3`,独立 `pnpm install --frozen-lockfile` + `pnpm build`,全量 `headless npx playwright test`)

```
  2 failed
    tests/e2e/m4-single-instance.spec.ts:19:1 › M4 same-profile second instance exits and focuses the hidden original; distinct profiles remain independent 
    tests/e2e/m4-single-instance.spec.ts:152:1 › M4 package open while deep in the app surfaces as an actionable toast, never a hard navigation 
  3 skipped
  121 passed (3.0m)
```

基线上 `:152` 以**完全相同**的方式失败(同样是 `_NET_SUPPORTING_WM_CHECK absent after 10s`,显示号 :7),甚至 `:19` 也失败——基线比分支多挂一个同族测试。摘录:

```
    Error: no window manager ever registered on :7 (_NET_SUPPORTING_WM_CHECK absent after 10s)
        at awaitManaged (/tmp/vd-19/suite/baseline/tests/e2e/support/window-manager.ts:63:10)
```

## 结论

- 唯一失败的 e2e 测试 `m4-single-instance.spec.ts:152` 满足环境性判定的全部条件:隔离重跑 3/3 全过,且基线 commit 以同一错误、同一位置(`window-manager.ts` 等待窗口管理器注册超时)失败。这是 xvfb 并行跑多个私有显示时窗口管理器注册竞态,属测试基建环境噪声,不是产品回归。
- 其余已知环境嫌疑(m3-controls:239、m4-window-state、m4-import-join:74)本轮全量跑均通过,无需分类。
- **无 blocking finding**:check、build 全绿,e2e 124/125 通过,唯一失败为环境性。
- /tmp 克隆已按要求在使用后删除(见下)。
