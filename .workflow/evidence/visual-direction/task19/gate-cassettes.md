# Task 19 门禁：磁带重录核查（cassette re-record audit）

日期：2026-12-07
测试树：**直接用 worktree `/home/shizuku/Project/Novelive-worktrees/vd-19`**，无需克隆——
`git log -1 --format=%H` = `git rev-parse visual-direction/integration` =
**6d5e89a3fadda29e15c35fb1207c4ee993788e2f**，integration 是 HEAD 的祖先且完全一致。
测试前后 `git status --short` 均为干净；重录产生的全部改动已先存入
`/tmp/vd-19/cassettes/recorded.diff`（4.6 MB）再用 `git apply -R` 反向还原。

## 判定口径

磁带 JSONL 每行带 `recordedAt` 时间戳，重录必然刷新；多个 author 并发录制导致行序
不稳定（visual-workbench README 明确这是既定约定）。因此判定的语义口径为：
**忽略 `recordedAt` 后按 key 多重集合比较**——key 集合、每 key 行数、请求哈希
（reqHash）、响应体、tags、case 全同即为「无漂移」。key 即请求字节的哈希，
key 不变 = 请求文本/参考图顺序/工具模式/schema 全部不变。

## 逐条命令执行结果

| # | 命令（逐字，仓库根执行） | 退出码 | 磁带 diff | 判定 |
|---|--------------------------|--------|-----------|------|
| 1 | `NL_REPLAY=strict pnpm exec tsx tests/fixtures/cassettes/m1a-preview/author.ts` | 0 | 有（18 行） | **良性**：key/reqHash/响应体全同，仅 recordedAt+行序 |
| 2 | `NL_REPLAY=strict pnpm exec tsx tests/fixtures/cassettes/m1a-preview/run.ts <新路径> create` | 0 | 无（磁盘 smoke） | 通过：3 章预览 2 卷摘要 |
| 3 | `NL_REPLAY=strict pnpm exec tsx tests/fixtures/cassettes/m1a-preview/run.ts <同路径> reopen` | 0 | 无 | 通过：0 次模型调用全部复用 |
| 4 | `pnpm exec tsx tests/fixtures/cassettes/m1a-synthesis/author.ts` | 0 | 有（28 行） | **良性**（同上） |
| 5 | `NL_REPLAY=strict pnpm exec tsx tests/fixtures/cassettes/m1a-synthesis/run.ts <新路径> whole` | 1 | — | **README 步骤名过时**：run.ts 实际只接受 `cold`/`resume`（脚本内断言）；用 `cold` 退出 0（5 请求）、`resume` 退出 0（6 请求）。minor 文档漂移，非磁带漂移 |
| 6 | `NL_REPLAY=strict pnpm exec tsx tests/fixtures/cassettes/m1b-art/author.ts` | 0 | 有（62 行） | **良性** |
| 7 | `NL_REPLAY=strict pnpm exec tsx tests/fixtures/cassettes/m1b-art/run.ts <smoke目录>` | 0 | 无 | 通过 |
| 8 | `NL_REPLAY=strict pnpm exec tsx tests/fixtures/cassettes/m1b-art/provider.ts` | 未运行 | — | 需要私有磁带 `$HOME/.local/novelive-tools/m1b-art-provider/cassette`（本机不存在）且为付费协调员专用；strict 模式不调用供应商，仅付费执行人用 `NL_REPLAY=record`。README 自身说明当前私有磁带会非零退出。**不属于可离线重录命令** |
| 9 | `NL_REPLAY=strict pnpm exec tsx tests/fixtures/cassettes/m1b-writer/author.ts` | 0 | 有（11 行） | **良性** |
| 10 | `NL_REPLAY=strict pnpm exec tsx tests/fixtures/cassettes/m1b-gate/author.ts`（无 README，与兄弟目录同约定） | 0 | 有（37 行） | **良性** |
| 11 | `pnpm exec tsx tests/fixtures/cassettes/m1a-offline/author.ts`（无 README） | 0 | 有（22 行） | **良性** |
| 12 | `NL_REPLAY=strict pnpm exec vitest run tests/unit/m2-chat.test.ts` | 0 | — | 30/30 通过 |
| 13 | `pnpm exec tsx tests/fixtures/cassettes/m2-chat/author.ts` | 0 | 有（31 行） | **良性** |
| 14 | `NL_REPLAY=record pnpm --filter @novelive/desktop exec tsx ../../tests/fixtures/cassettes/m2-chat/record.ts` | 未运行 | — | **付费供应商命令**：要求 `NL_CASSETTE_DIR`/`NL_USAGE_CSV` 私有仓库外路径 + `NL_REPLAY=record` + 受供中继；README 明确「授权协调员专用，不可用私有录制替换确定性回归夹具」。.env.local 只有 `NL_IMAGE_*` 两个变量，无私有路径。`.env.local` 内容不落盘不打印。**不能离线运行；属于指定付费执行人命令，非遗忘重录** |
| 15 | `NL_REPLAY=strict pnpm exec tsx tests/fixtures/cassettes/m2-gate/author.ts` | 0 | 有（15 行） | **良性**（单独重跑验证：0 missing/0 added/0 changed） |
| 16 | `NL_REPLAY=strict xvfb-run -a pnpm exec tsx tests/fixtures/cassettes/m2-gate/record.mjs`（经 headless 包装） | 1 | — | **T14-07 已知故障，不计入**：mock relay 不派发 `submit_scene`，UI 重写差异区域复选框永不出现，Playwright 期望 `not toHaveCount` 超时（14 次解析均为 0 元素）。失败前曾部分覆写 cassette.jsonl（13→11 行，键漂移）——属 record.mjs 崩溃残留，非 author 漂移；已还原并单独验证 author 干净 |
| 17 | `NL_REPLAY=strict pnpm exec tsx tests/fixtures/cassettes/m2-revisions/author.ts` | 0 | 有（12→13 行） | **注意：键 `0e67076d302e0207` 从 1 行变 2 行**，两行字节完全相同（同一 key 的重复行，响应体/tags/case 全同）。非请求内容漂移——是录制器对重复请求多写了一行；重跑两次均稳定复现 13 行（确定性行为）。strict 回放 `tests/unit/m2-revisions.test.ts` 12/12 通过。评级 **minor**（多写的重复行无害但使磁带与上游提交不同；提示上游录制器对相同 key 的去重行为在某次改动后变化） |
| 18 | `NL_REPLAY=strict pnpm exec tsx tests/fixtures/cassettes/m2-revisions/run.ts <smoke目录>` | 0 | 无 | 通过 |
| 19 | `NL_REPLAY=strict pnpm exec tsx tests/fixtures/cassettes/m4-gate/author.ts` | 0 | 有（76 行） | **良性** |
| 20 | `NL_REPLAY=strict pnpm exec tsx tests/fixtures/cassettes/m4-gate/author.ts --epub` | 0 | 有（27 行） | **良性** |
| 21 | `NL_REPLAY=strict pnpm exec tsx tests/fixtures/cassettes/polish-journey/author.ts` | 0 | 有（40 行） | **良性** |
| 22 | `pnpm exec tsx tests/fixtures/cassettes/style-library/author.ts` | 0 | 有（103 行） | **良性** |
| 23 | `NL_REPLAY=strict pnpm exec tsx tests/fixtures/cassettes/visual-workbench/author.ts` | 0 | **完全无 diff** | 逐字节复现（README 声称的 43/43 键稳定成立），连行序都未变 |
| 24 | `pnpm exec tsx tests/fixtures/cassettes/visual-workbench/verify.ts` | 0 | — | 通过：合并磁带 strict 重放驱动序列，每个请求中键 |
| 25 | art-review-style-items | 不可重录 | — | README 明确**禁止重录**（真实供应商证据，键重基于占位图，重录会使响应不再是 W5 证据）。替代验证：`NL_REPLAY=strict pnpm exec vitest run tests/unit/art-review-style-items.test.ts` 退出 0，2/2 通过——占位图重放路径在 integration head 上仍然精确命中已提交键 |

## strict 回放抽验（integration head）

| 测试 | 结果 |
|------|------|
| tests/unit/m2-revisions.test.ts | 12/12 通过 |
| tests/unit/art-review-style-items.test.ts | 2/2 通过 |
| tests/unit/style-library.test.ts | 31/31 通过 |
| tests/unit/m1a-synthesis.test.ts | 77/77 通过 |
| tests/unit/m2-chat.test.ts | 30/30 通过 |

## 结论

**无 MAJOR 发现**：没有任何一个已提交磁带的请求字节（key/reqHash 覆盖的提示词文本、
参考图顺序、工具 schema、模型 id）与 integration head 当前代码产生的请求漂移。
所有 author 重录 diff 仅为 `recordedAt` 时间戳与并发行序。

分级明细：

- **minor（2 项）**：
  1. m2-revisions 重录多出一行与既有行字节完全相同的重复行（key `0e67076d302e0207`，
     视觉审计 SSE 响应）。确定性复现、回放全绿、无内容漂移；疑为上游某次改动后
     录制器对同 key 重复请求不再去重（或该请求现在被发出两次——两种解释都不影响
     回放正确性，因 strict 按 key 命中）。
  2. m1a-synthesis README 的 smoke 步骤名（`whole`/`checkpoint`/`reopen`）与
     run.ts 实际接受的 `cold`/`resume` 不一致——文档过时，非磁带问题。
- **T14-07 已知（不计入）**：m2-gate `record.mjs`/`relay.mjs` Electron 重录链
  如预期 broken：relay 缺少 `submit_scene` 派发，重写差异 UI 永不出现，
  退出码 1。`author.ts` 本身干净，已单独验证。
- **不可离线运行（按 README 属指定角色，非遗忘）**：m2-chat `record.ts`（付费
  协调员）、m1b-art `provider.ts`（付费执行人+私有磁带，README 自述当前非零退出）、
  art-review-style-items（禁止重录，已用 strict 回放验证）。

工作树已还原：`git apply -R /tmp/vd-19/cassettes/recorded.diff` 后
`git status --short` 全空。diff 原件留存于 `/tmp/vd-19/cassettes/recorded.diff`。
