# 12 · 检查输出

基线：`7a73cdf1e314911e59a01b284286de1eb102f9cd`。录制回放不访问真实模型；未解密。

补丁：`12.patch`，SHA-256 `e65c59b71ea6389e6bee0342cd3036486f5e5951081797a2ad3bc9844f0c6c2e`；`git diff --check` 与基线索引上的 `git apply --check --cached` 均退出 0。

## 指定用例

```sh
NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k3-source.test.ts
```

退出码：`0`。

```text

 RUN  v5.1.1 /workspace/scratch/65c1eaa77d32/novelive-v8-12


 Test Files  1 passed (1)
      Tests  3 passed (3)
   Start at  04:18:08
   Duration  4.82s (import 40%, tests 34%, transform 26%)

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
      Tests  1639 passed (1639)
✓ built in 13.80s
✓ built in 445ms
✓ built in 4.09s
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
      - [pid=2790][err] [2790:1215/042030.922236:FATAL:chrome/browser/process_singleton_posix.cc:319] Check failed: . socket() failed: Operation not permitted (1)
      - [pid=2835][err] [2835:1215/042033.480864:FATAL:chrome/browser/process_singleton_posix.cc:319] Check failed: . socket() failed: Operation not permitted (1)

# 末尾输出
      53 | 	)
      54 |
    > 55 | 	const app = await electron.launch({
         | 	            ^
      56 | 		executablePath: require('electron'),
      57 | 		args: ['apps/desktop', '--no-sandbox', `--user-data-dir=${profileDir}`],
      58 | 		env: {
        at launchV8Electron (/workspace/scratch/65c1eaa77d32/novelive-v8-12/tests/e2e-v8/support/shoot.ts:55:14)
        at /workspace/scratch/65c1eaa77d32/novelive-v8-12/tests/e2e-v8/shell.spec.ts:164:25

    Error Context: ../../../../tmp/v8-playwright/results-2913-1797276036153/shell-真实工程：创建系列及多卷，打开会话宿主，Esc-按层返回/error-context.md

  4 failed
    tests/e2e-v8/kit.spec.ts:90:1 › kit controls: every primitive is interactive ───────────────────
    tests/e2e-v8/shell.spec.ts:13:2 › 真实入口：两步欢迎、书库和通知（no-preference） ───────────────────────────────
    tests/e2e-v8/shell.spec.ts:13:2 › 真实入口：两步欢迎、书库和通知（reduce） ──────────────────────────────────────
    tests/e2e-v8/shell.spec.ts:161:1 › 真实工程：创建系列及多卷，打开会话宿主，Esc 按层返回 ────────────────────────────────
  15 did not run
```

