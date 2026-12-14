# v8-rebuild 57 · G1 第二轮遗留

基线 `0949dc9d4269f43aacd732290401eb023ffc472f`。补丁 `57.patch` 来自 `git diff --binary 0949dc9d4269f43aacd732290401eb023ffc472f`，仅含任务卡白名单中的 15 个路径。基线独立索引 `git apply --cached --check`、当前工作树 `git apply --reverse --check`、`git diff --check` 均退出 0。

## 三项对账

| 项目 | 实现（补丁后） | 测试断言 |
| --- | --- | --- |
| B1 外部正则导入移到配置能力 | `packages/creator/src/infra/config/import-regex.ts:12,88,109,158,176`；`packages/creator/src/infra/config/index.ts:3`；`packages/creator/src/config/index.ts:53`。契约仅留类型与校验：`packages/creator/src/contract/config-replacements.ts:3,9,27`、`packages/creator/src/contract/index.ts:23-27` | `tests/unit/agent-crew-contract.test.ts:471-475,477-503,506-523`：契约不导出，嵌套脚本、上下文筛选、禁用、命中替换、跳过计数、普通规则和错误分类 |
| B5 Skeleton 语义宽高和门禁 | `packages/ui/src/kit/feedback/Skeleton.tsx:4-13,23-24,36-37`；`packages/ui/src/kit/feedback/Skeleton.module.css:3-5`；`packages/ui/src/features/library/Library.tsx:133`；`packages/ui/src/dev/KitCompositeViews.tsx:1001-1003`；`scripts/check-ui-components.mjs:255,374-378` | `tests/unit/ui-control-kit.test.ts:939-946,1160-1179` 检查 DOM Token 和延迟；`tests/unit/ui-design-primitives.test.ts:568,614-619,628-653` 检查书库旧例及三行样例的五处违规，满宽不报 |
| B5 Modal 移除数字入口，hooks 纳入默认扫描 | `packages/ui/src/kit/feedback/Modal.tsx:18,29,63`；`packages/ui/src/hooks/useRegenerate.tsx:308,360,391` 切到 input、confirm、wide；`scripts/check-ui-components.mjs:13,625-642` | `tests/unit/ui-control-kit.test.ts:183-198,203-215` 检查三档、默认尺寸与无行内宽度；`tests/unit/ui-design-primitives.test.ts:569-571,614-626` 检查旧宽度和真实的默认扫描文件列表 |

## 命令与输出

Node 24.22.3、pnpm 12.21.0。未解密，未调用真实模型供应商。云端无硬件 Vulkan，第一次全套检查中 `m3-upscale.test.ts` 有四项报 `vkCreateInstance failed -9 / Invalid GPU Device`；改用本机软件 Vulkan 驱动重新运行原测试及真实 Upscayl 二进制，未改测试条件或项目配置。

环境指定 Mesa Lavapipe（`VK_ICD_FILENAMES` 指向其 `lvp_icd.json`，`LD_LIBRARY_PATH` 含相应动态库目录），执行 `NL_REPLAY=strict pnpm check && pnpm build && pnpm check:boundaries`，整链退出 0。各阶段末尾摘录：
```text
Checked 991 files in 478ms. No fixes applied.
Found 3 warnings.
Found 1 info.
 Test Files  113 passed (113)
      Tests  1641 passed (1641)
   Duration  52.71s (tests 70%, import 27%, transform 2%)
✓ built in 11.79s
✓ built in 247ms
✓ built in 4.05s
  creator-contract-isolation                 0       0  OK
  ui-cycle-runtime-edges                     0       0  OK
  ui-cycle-all-edges                         0       0  OK
  max-file-lines                             0       0  OK
```
Biome 报告的三条警告和一条提示均在未修改文件。

`NL_REPLAY=strict pnpm exec vitest run tests/unit/agent-crew-contract.test.ts tests/unit/ui-control-kit.test.ts tests/unit/ui-design-primitives.test.ts`，退出 0。
```text
Test Files  3 passed (3)
     Tests  222 passed (222)
```

`rg -n "parseImportedRegexRules|\{\{match\}\}" packages/creator/src/contract`、`rg -n "legacySizes" packages/ui/src`：均无输出，退出码均为 1（无匹配）。对照基线，正则字面量解析函数体、外部格式识别与整段转换代码逐字一致。

`node scripts/check-ui-components.mjs`：退出 0，无输出。仅先更新门禁、尚未迁移调用时，同一默认命令在 KitCompositeViews 的 1001–1003 行报出五个尺寸，在 useRegenerate 的 308、360、391 行报出三处 width，另在第 399 行报出原生按钮，已改用现有 `Button variant="unstyled"`，保留样式、点击和禁用逻辑，没有新增豁免。

还原书库旧例：
```sh
echo 'const view = <Skeleton height={120} />' >../Library57.tsx
node scripts/check-ui-components.mjs ../Library57.tsx
```
退出 1，末尾：
```text
../Library57.tsx:1:24: novelive/no-inline-ui-style: Use a semantic size instead of a fixed "height" on <Skeleton>
```

## 未验证：Electron 界面交互

`xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts`：退出 1，重试相同。Xvfb 与 Electron 都无法创建所需 Unix 套接字，应用未启动，不据此判断 UI 行为。需在允许本地 Unix 套接字的机器重跑。
```text
Error: electron.launch: Process failed to launch!
FATAL:chrome/browser/process_singleton_posix.cc:319] Check failed: . socket() failed: Operation not permitted (1)
4 failed
  tests/e2e-v8/kit.spec.ts:90:1 › kit controls: every primitive is interactive
  tests/e2e-v8/shell.spec.ts:13:2 › 真实入口：两步欢迎、书库和通知（no-preference）
  tests/e2e-v8/shell.spec.ts:13:2 › 真实入口：两步欢迎、书库和通知（reduce）
  tests/e2e-v8/shell.spec.ts:161:1 › 真实工程：创建系列及多卷，打开会话宿主，Esc 按层返回
15 did not run
```

