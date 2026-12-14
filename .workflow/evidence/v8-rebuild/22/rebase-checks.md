# 22：叠加 61 与 27 后的 N1 回归

基线 `7adea47e9b779bfdb873e109a5de82aeedfc09a9`。原 22 补丁在此基线上无文本冲突；未动原基线分支。新 `22.patch` 是从该基线导出的完整 22，而不是只含本次修复的增量。75 文件，+7045 / −1765；SHA-256 `ce12433e7be6490db076519e79bc508e863a9ac23822da1c4b836989ae31d206`。干净基线 `git apply --check --cached` 与 `git diff --check` 均退出 0。

## 复现与修复

合并后的原代码复现了 N1：先停、只授权左图、重启并继续，`resumeRefs` 除了右图的未知请求，还多了一条 `reason=needs_attention, sessionId=null` 的整章执行引用。修复前定向退出 1，原断言收到两个入口。

`packages/creator/src/crew/workflow/steps/paint.ts:595–652`：章节出图按作品与目标查现有未核实请求。已有请求级入口的缺图仍使章节待处理，不继续发布，但把当前结果标为等待资产，避免队列再创建整章中断。其他没有请求级阻断的失败保留原处理，不清手停、不授权、不重发，不改 spec。

原断言未改（`tests/unit/v8/k5-queue.test.ts:1072–1127`）：重启继续后总出图请求为 3，新增那次只针对 `cg-left`；右图原尝试及事项不变，`retry_approved_at` 仍为空，唯一续办入口是右图的未知请求。K7 的正式占位写入与停等不写图用例一同运行。

## 命令及输出

### red（退出 1）

```sh
NL_REPLAY=strict VITEST_MAX_WORKERS=3 pnpm exec vitest run tests/unit/v8/k5-queue.test.ts -t '批次中两张图都未知'
```

```text
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: expected [ { …(9) }, { …(7) } ] to deeply equal [ ObjectContaining{…} ]
      "sessionId": "0ac8b6cf-a16f-4cef-8a05-5c5ddcfc7dcd",
+     "reason": "needs_attention",
+     "sessionId": null,
 Test Files  1 failed (1)
      Tests  1 failed | 17 skipped (18)
```

### targeted（退出 0）

```sh
NL_REPLAY=strict VITEST_MAX_WORKERS=3 pnpm exec vitest run tests/unit/v8/{k5-queue,k6-attempts,k6-publication,k7-import,k7-settings,k7-workflow}.test.ts
```

```text

 RUN  v5.1.1 <checkout>


 Test Files  6 passed (6)
      Tests  69 passed (69)
   Start at  08:18:00
   Duration  16.47s (tests 82%, import 15%, transform 3%)

```

### check-without-vulkan（退出 1）

```sh
NL_REPLAY=strict VITEST_MAX_WORKERS=3 pnpm check
```

```text
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 4 ⎯⎯⎯⎯⎯⎯⎯
vkCreateInstance failed -9
vkCreateInstance failed -9
vkCreateInstance failed -9
🚨 Error: Invalid GPU Device
vkCreateInstance failed -9
vkCreateInstance failed -9
vkCreateInstance failed -9
🚨 Error: Invalid GPU Device
 Test Files  1 failed | 128 passed (129)
      Tests  4 failed | 1748 passed (1752)
```

### vulkan（退出 0）

```sh
VK_DRIVER_FILES=<lavapipe-icd-json> LP_NUM_THREADS=4 NL_REPLAY=strict VITEST_MAX_WORKERS=3 pnpm exec vitest run tests/integration/m3-upscale.test.ts
```

```text

 RUN  v5.1.1 <checkout>


 Test Files  1 passed (1)
      Tests  6 passed (6)
   Start at  08:17:24
   Duration  9.89s (tests 87%, import 11%, transform 2%)

```

### check（退出 0）

```sh
VK_DRIVER_FILES=<lavapipe-icd-json> LP_NUM_THREADS=4 NL_REPLAY=strict VITEST_MAX_WORKERS=3 pnpm check
```

```text
 RUN  v5.1.1 <checkout>


 Test Files  129 passed (129)
      Tests  1752 passed (1752)
   Start at  08:17:57
   Duration  97.80s (tests 71%, import 28%, transform 1%)

     Import  968 modules were evaluated 3467 times · 76.06s total, 28% of tracked time
             ~8.37s faster with isolate: false — shared modules are evaluated once per worker instead of once per file
             learn more: https://vitest.dev/guide/improving-performance#test-isolation

```

### build（退出 0）

```sh
NL_REPLAY=strict VITEST_MAX_WORKERS=3 pnpm build
```

```text
../../apps/desktop/out/renderer/assets/noto-sans-tc-chinese-traditional-400-normal-B_Fp4KPb.woff   1,363.92 kB
../../apps/desktop/out/renderer/assets/noto-sans-tc-chinese-traditional-500-normal-BC-pO_32.woff   1,373.14 kB
../../apps/desktop/out/renderer/assets/noto-sans-tc-chinese-traditional-700-normal-tmC8TKCZ.woff   1,381.43 kB
../../apps/desktop/out/renderer/assets/noto-sans-sc-chinese-simplified-400-normal-CN8EQoOj.woff    1,564.08 kB
../../apps/desktop/out/renderer/assets/noto-sans-sc-chinese-simplified-500-normal-CtDGG6sn.woff    1,575.14 kB
../../apps/desktop/out/renderer/assets/noto-sans-sc-chinese-simplified-700-normal-CDPtaw17.woff    1,586.93 kB
../../apps/desktop/out/renderer/assets/noto-sans-jp-japanese-400-normal-Cz5vNlQ5.woff              1,588.12 kB
../../apps/desktop/out/renderer/assets/noto-sans-jp-japanese-500-normal-CaN3BSiH.woff              1,596.72 kB
../../apps/desktop/out/renderer/assets/noto-sans-jp-japanese-700-normal-D4PLyfcv.woff              1,605.44 kB
../../apps/desktop/out/renderer/assets/index-1SzI_3pi.css                                            218.19 kB
../../apps/desktop/out/renderer/assets/index-ZAGWqiAA.js                                           1,699.95 kB
✓ built in 3.15s
```

### boundaries（退出 0）

```sh
NL_REPLAY=strict VITEST_MAX_WORKERS=3 pnpm check:boundaries
```

```text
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

未调用真实模型，未跑原生 Electron，未提交、推送或修改文档。
