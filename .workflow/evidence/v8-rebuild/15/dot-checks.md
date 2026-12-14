# 15 · 检查输出

基线：`7a73cdf1e314911e59a01b284286de1eb102f9cd`。录制回放不访问真实模型；未解密。

补丁：`15.patch`，SHA-256 `9b83716cd6ac5ebf4d4fe7134f91b2dc341e11b9fe8beda5615782505b99e3d7`；`git diff --check` 与基线索引上的 `git apply --check --cached` 均退出 0。

## 指定用例

```sh
NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k2-sessions.test.ts
```

退出码：`0`。

```text

 RUN  v5.1.1 /workspace/scratch/65c1eaa77d32/novelive-v8-15


 Test Files  1 passed (1)
      Tests  9 passed (9)
   Start at  04:26:47
   Duration  4.53s (tests 50%, import 36%, transform 14%)

```

## 全量检查、构建及边界

```sh
NL_REPLAY=strict pnpm check && pnpm build && pnpm check:boundaries
```

退出码：`0`。

```text
  creator-subdomain-index                   37      32  DOWN (-5)
  creator-cycle-runtime-edges                0       0  OK
 Test Files  117 passed (117)
      Tests  1646 passed (1646)
✓ built in 11.47s
✓ built in 276ms
✓ built in 3.67s
  creator-subdomain-index                   37      32  DOWN (-5)
  creator-cycle-runtime-edges                0       0  OK

# 末尾输出
  package-dag (hard)                         0       0  OK
  no-cross-package-relative (hard)           0       0  OK
  no-raw-json-contract (hard)                0       0  OK
  unanalyzable-dynamic-import (hard)         0       0  OK
  no-test-file-import (hard)                 0       0  OK
  creator-layer-dag                         10      10  OK
  creator-contract-isolation                 0       0  OK
  creator-subdomain-index                   37      32  DOWN (-5)
  creator-cycle-static-edges                 0       0  OK
  creator-cycle-runtime-edges                0       0  OK
  creator-cycle-dynamic-edges                0       0  OK
  creator-cycle-all-edges                   21      21  OK
  creator-cycle-all-edge-files              12      12  OK
  ui-layer-dag                               0       0  OK
  ui-feature-isolation                       0       0  OK
  ui-page-private-import                     0       0  OK
  ui-cross-page-private-import               0       0  OK
  ui-shell-private-import                    0       0  OK
  ui-components-private-import               0       0  OK
  ui-kit-private-import                      0       0  OK
  ui-cycle-runtime-edges                     0       0  OK
  ui-cycle-all-edges                         0       0  OK
  max-file-lines                             0       0  OK
```

## 无头 Electron

```sh
NL_REPLAY=strict xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts
```

退出码：`1`。

```text
      - [pid=2781][err] [2781:1215/042842.641593:FATAL:chrome/browser/process_singleton_posix.cc:319] Check failed: . socket() failed: Operation not permitted (1)
      - [pid=2826][err] [2826:1215/042843.731958:FATAL:chrome/browser/process_singleton_posix.cc:319] Check failed: . socket() failed: Operation not permitted (1)

# 末尾输出
      53 | 	)
      54 |
    > 55 | 	const app = await electron.launch({
         | 	            ^
      56 | 		executablePath: require('electron'),
      57 | 		args: ['apps/desktop', '--no-sandbox', `--user-data-dir=${profileDir}`],
      58 | 		env: {
        at launchV8Electron (/workspace/scratch/65c1eaa77d32/novelive-v8-15/tests/e2e-v8/support/shoot.ts:55:14)
        at /workspace/scratch/65c1eaa77d32/novelive-v8-15/tests/e2e-v8/shell.spec.ts:164:25

    Error Context: ../../../../tmp/v8-playwright/results-2904-1797276525923/shell-真实工程：创建系列及多卷，打开会话宿主，Esc-按层返回/error-context.md

  4 failed
    tests/e2e-v8/kit.spec.ts:90:1 › kit controls: every primitive is interactive ───────────────────
    tests/e2e-v8/shell.spec.ts:13:2 › 真实入口：两步欢迎、书库和通知（no-preference） ───────────────────────────────
    tests/e2e-v8/shell.spec.ts:13:2 › 真实入口：两步欢迎、书库和通知（reduce） ──────────────────────────────────────
    tests/e2e-v8/shell.spec.ts:161:1 › 真实工程：创建系列及多卷，打开会话宿主，Esc 按层返回 ────────────────────────────────
  15 did not run
```

## 首轮失败与复跑

首轮全量 1645/1646：旧 M2 测试夹具缺少 Ada 的结构化资产归属，正式资产写入因此拒绝。补齐夹具，并确保正式注册表和数据库在缺少显式 `depicts` 时都保留已解析归属；未修改原有的生成 1 张／3 张数量断言。上方是修复后的完整复跑。

## 与 12 合入的预检

用独立临时 Git 索引先应用原样 `12.patch`，再试 `git apply --3way --cached 15.patch`，退出 1。未改工作树或推仓。三方合并只留下两处冲突：

- `packages/creator/src/app/handlers/bible-assets.ts`：保留 12 的 `bibleCitations` 导入和 15 的 `toBibleAssetDto` 导入；不要保留 15 已删除的 `inferAssetKindFromId`。
- `packages/creator/src/contract/crew.ts`：同时保留 15 从 `./sessions` 导出的 `sessionSummarySchema` 和 12 从 `./source-commands` 导出的 `sourceCommands`。

这不是 15 的基线应用失败。`15.patch` 独立应用到 7a73cdf1 的检查退出 0。未运行 12 + 15 联合套件。
