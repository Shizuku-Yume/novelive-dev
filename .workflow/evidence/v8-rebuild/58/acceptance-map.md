# v8-rebuild 58 · 会话出处与章节后继

从 `Shizuku-Yume/novelive-dev` 直接拉取 `9e634fa00ce424fc3ebbcd8e7610bff5c62369b5`，补丁只含任务卡内 12 个文件。没有解密、访问真实模型、推仓或改动任务 13 的派单范围。

真实 EPUB 里有两段“她推开门。”。选第二处的“推开门”存稿发送，按两端 UTF-16 偏移 `[1, 4)` 追踪：`ch0002/p0003` → 拆分后 `ch0003/p0001` → 合并后 `ch0002/p0003` → 移出目录后 `orig0001/p0003`。用户消息和成员回复的原段锚点、片段及偏移始终相同。移出目录后仍能读原段，但无后继的旧章不能再打开或新建会话。

## 三项对账

下列行号均以应用补丁后的文件为准。C = `packages/creator/src`，K2 = `tests/unit/v8/k2-sessions.test.ts`，K3 = `tests/unit/v8/k3-source.test.ts`。

| 验收项 | 实现 | 断言 |
| --- | --- | --- |
| 1. 原文分支、发送、草稿、成员回复及会话条目使用同一出处 | `C/contract/source.ts:14–19`、`C/contract/drafts.ts:17–49`、`C/contract/sessions.ts:104–106,231–242`；`C/app/handlers/sessions.ts:331–340`；`C/agent-runtime/session/index.ts:10–38,70–91`、`C/agent-runtime/runtime.ts:742–751`、`C/agent-runtime/session-store.ts:51,304–308` | K2:219–262 拒绝重复锚点、保留对象引用；K3:635–675 草稿与仅引用发送，685–713 原句和成员回复，723–737 资料员实际读取与搜索回复的出处 |
| 2. 同事务写拆分多个后继、合并逐旧章同一后继、删除空数组 | `C/import/bootstrap/revise-project.ts:85–86,146–150`、`C/import/bootstrap/layout.ts:214–252,255–311,350–369`；`C/domain/sessions/anchors.ts:159–198`。按重排前后共有原段收集后继，不把移出目录的参考段当后继 | K2:345–393 事务外拒绝、回滚、原名、无有效后继和仅部分有效；K3:744–759 在重定向与新位置均可见后让 SQLite 中止写入，断言一起回滚；760–806 查两次拆合结果和空后继，815–838 同名新章不能复用失效会话地址 |
| 3. 录制回放中打开后继、解析同一原段 | `C/app/handlers/sessions.ts:432–440,472–489,515–526`、`C/domain/sessions/anchors.ts:201–217`、`C/domain/sessions/turn.ts:7–33`；`C/app/handlers/source.ts:25–29`、`C/domain/source/citations.ts:186–230`。打开保留原会话 ID，优先使用明确指定且有效的后继，否则取首个有效后继；历史查询仍保留原锚点。无后继报 `not_found` | K3:159–174,602–644 录制与严格回放及同文异段；676–714,722,755,779,801,814 比对路由、高亮、锚点及首尾偏移；761–799 保留旧会话身份、命中拆出的两章和合并目标；807–813,835–838 无后继时拒绝，未新建 |

## 命令及末尾输出

Node 24.22.3，pnpm 12.21.0。使用缓存安装锁定依赖。Linux 使用 Mesa Lavapipe 软件 Vulkan，设置 `VK_ICD_FILENAMES` 和 `LD_LIBRARY_PATH` 指向对应驱动与动态库。

`git diff --binary 9e634fa00ce424fc3ebbcd8e7610bff5c62369b5 > 58.patch`。独立基线索引 `git apply --cached --check`、工作树 `git apply --reverse --check`、`git diff --check` 均退出 0。补丁 SHA-256：`1dfe688d18d3ae668fb894e21009c0ea268ba6021920d0eab87af052f6a981ef`。

`rg -n "const range = obj" packages/creator/src/contract/drafts.ts`：无输出，退出 1（无匹配）。基线匹配 `19:const range = obj({`。

`NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k2-sessions.test.ts tests/unit/v8/k3-source.test.ts`：退出 0。
```text
 Test Files  2 passed (2)
      Tests  14 passed (14)
   Duration  7.87s (tests 68%, import 21%, transform 11%)
```

整套检查首轮发现，自动制作也以 pi 的 user 角色派发指令，工具读过的段落被附加到了自动制作记录，触发 W2 的 DTO 检查。已把引用上下文限定为真实会话消息，未修改 W2 或扫描器。`NL_REPLAY=strict pnpm exec vitest run tests/unit/agent-crew-w2-e2e.test.ts tests/unit/v8/k2-sessions.test.ts tests/unit/v8/k3-source.test.ts`：退出 0。
```text
 Test Files  3 passed (3)
      Tests  27 passed (27)
   Duration  10.18s (tests 70%, import 20%, transform 10%)
```

`NL_REPLAY=strict pnpm check && pnpm build && pnpm check:boundaries`：整链退出 0，各阶段末尾摘录：
```text
Checked 1014 files in 809ms. No fixes applied.
Found 6 warnings.
Found 17 infos.
 Test Files  118 passed (118)
      Tests  1651 passed (1651)
   Duration  64.00s (tests 69%, import 28%, transform 2%)
✓ built in 11.71s
✓ built in 367ms
✓ built in 3.52s
  creator-layer-dag                         10      10  OK
  creator-contract-isolation                 0       0  OK
  creator-subdomain-index                   37      32  DOWN (-5)
  creator-cycle-static-edges                 0       0  OK
  creator-cycle-runtime-edges                0       0  OK
  creator-cycle-dynamic-edges                0       0  OK
  creator-cycle-all-edges                   21      21  OK
  creator-cycle-all-edge-files              12      12  OK
  ui-cycle-runtime-edges                     0       0  OK
  ui-cycle-all-edges                         0       0  OK
  max-file-lines                             0       0  OK
```

## 未验证及范围

`xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts` 退出 1，重试相同。Electron 创建本地 Unix 套接字被拒，未进入窗口，不能据此判断桌面交互。需在允许本地套接字的环境复跑。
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

- 本单写入入口是派单指定的 `import.revise → import/bootstrap/layout.ts → remap`。另一条资料员工具 `source_edit_volumes → remapChapters` 的旧原段断言照跑；该入口不在本次重定向接线中，未改任务 13 的 `crew/tools/source`。直接从 `domain/source` 反向导入 `domain/sessions` 会与 `domain/project → domain/source` 形成静态环。
- 本次旧会话验证在同一作品内。六卷合并的既有测试验证原段定位；被移除作品的会话跨作品迁移不在本单验证范围，当前库对删除作品仍按外键级联处理。

