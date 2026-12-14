已完成工作树 `/home/shizuku/Project/Novelive-worktrees/v8-17-dot`（分支 `v8-dot/17`）的收尾修改与验证，未提交、未推送、未触碰主检出及 `packages/ui`、`apps`、`packages/player`、`.workflow/`。

---

### 一、各项改动（`文件:行`）

1. **S43 / C17 共用造型夹具（显式角色身份与画风绑定）**
   - `tests/fixtures/v8-k6.ts:48-83`：`adoptStyledCharacter` 增加显式 `characterId: string` 入参，注册候选时同时写入 `metadata: { characterId }` 与 `depicts: { characters: [characterId] }`，并绑定当前已正式采用的 `main_visual.currentContent` 作为 `styleRef`；未改发布门禁，未放宽范围过滤，未手插 `uses` 行。
   - `tests/unit/v8/k6-publication.test.ts:331,385`、`tests/unit/v8/k3-board.test.ts:527`：调用方显式传入 `'rin'`。

2. **通用采用 / 本地上传与失败认领一致性（S39）及画风依赖失效（S41）**
   - `packages/creator/src/domain/assets/store.ts:88-95,182-212,472-575,731-754`：
     - `writeFormalAssetLocked` 在 `origin !== 'placeholder'` 的同一 `commitDomainWrite` 事务中，若该素材存在未认领的 `source_kind='asset_failure'` 开放事项，自动通过 `claimFailure` 写入 `asset_resolution`（`candidate` / `upload`）、令旧 `change_visual` 提案过期、将原 `asset_attempt` 置为 `adopted` 并关闭 `crew_item`，结果经 `claimedFailure` 返回。
     - `adoptFormalAssetCandidateLocked` 允许通用 `bibleAssets.adoptCandidate` 采用开放失败尝试所指的监修拒审候选（与 `pendingCandidatePage` 和 `workflow.asset.adoptCandidate` 保持同一边界）。
     - `markDependentAssetsStale` 在 `kind === 'style'` 且内容变化时，将 `metadata.styleRef.contentId` 指向旧画风的已绘资产一并标为 `stale` 并递增修订，纳入 `staleDependentAssetIds`。
   - `packages/creator/src/app/handlers/bible-assets.ts:78-112`：`finishFormalWrite` 在存在 `result.claimedFailure` 时回写 `asset_resolution.result_ref` 并广播 `workflow.assetChanged`，使通用采用 / 上传与 `workflow.asset.*` 回执完全一致。

3. **全量套件回归根因修复**
   - `packages/creator/src/domain/assets/attempts/index.ts:363-389`：`registerInspectionFailure` 仅在传入 `candidateId` 时要求已有资产行，允许出图前内容安全拒绝（无候选、无资产行、`targetRevision = 0`）照常提交降敏提案（恢复 `agent-crew-roles.test.ts:2297`）。
   - `packages/creator/src/project/publication.ts:12-30`：`chapterStates` 按 `Number(published) === 1` 判定（v8 创作流程里 `chapter.published` 与 `publication_id` 同事务写入；同时兼容 `importProject` 另存独立工程与无 `chapter_publication` 行的包导入场景，恢复 `m5-archive.test.ts`、`m1b-player.test.ts`、`polish02-slice5.test.ts`）。
   - `tests/unit/m1b-player.test.ts:222-237`：按 K6 新契约补齐 `playable` 字段断言。
   - `tests/fixtures/crew-decisions.ts:375-382`：`idle()` 的 `expect.poll` 在 124 文件并行满载时使用 `timeout: 10_000` 避免默认 1s 轮询饿死。

4. **防御性检查删减**
   - `packages/creator/src/domain/project/stores/bible-index.ts:18-24`：删除冗余且吞错的 `SELECT json_valid(?)` 提前返回（此前已 `DELETE` 旧索引行）。
   - `packages/creator/src/domain/board/index.ts:9-15,107-109,204-209`：`projectionSeq` 去掉不存在作品时回退 `?? 0`；`chaptersPage` 对未知 `workId` 显式抛 `not_found`，游标去掉 `String(page.at(-1)?.chapter_id)` 的 `?.`。
   - `packages/creator/src/domain/bible/page.ts:212`：去掉冗余的 `more && last` 判断（`limit >= 1` 已保证 `more` 时 `last` 非空）。
   - 其余 Dot 变更文件经 `biome check --write` 统一整理 import 排序与格式（零 lint 错误，无忽略标注，无 `as any`）。

5. **补齐测试断言**
   - `tests/unit/v8/k6-attempts.test.ts:93-121,144-205,270-303,614-706`：补齐 S39 迟到 K1 确认回显（败方提案 `expired`、零重复 `decision`、胜方重复确认回显原 `decisionId` 与真实 `waiting` 状态、冲突选择拒绝、迟到 `usePlaceholder`/`skip` 回显原胜出回执）及通用 `bibleAssets.replaceUpload` / `bibleAssets.adoptCandidate` 认领失败的一致性。
   - `tests/unit/v8/k6-publication.test.ts:368-418,445-448,539-585,604-698`：补齐 S43 未采用候选不热换、R:596 指定 `ch-2` 可玩章正向编译与 `playerStatus`、S36 重启持久性与结构性改稿不走纯文字重编译覆盖旧发布、S41 画风变更标过期后保留既有发布并由新画风造型自动重新发布刷新试玩门禁。
   - `tests/unit/v8/k3-board.test.ts:643-658,690`：补齐 R:610/R:613 参考图上传后 `references`、`uses`、`relations`、`details` 联合读取且不改动正式资产版本，以及素材分页尾页 `nextCursor === null`。

---

### 二、S36 / B11 结论与依据

- **结论：属于测试夹具的双运行时启动时序问题，而非产品缺陷；保留 `crew.overview` 预热并补充注释、重启校验与结构性改稿覆盖。**
- **依据**：
  - 真实产品进程由 `packages/creator/src/app/host/runtime.ts:188` 创建**唯一** `CrewAppRuntime`，`crew.*` 与 `editor.*`（`app/host/editor.ts:147` `crewApp.recordManualChapterSave`）共用同一实例与 `this.restored` 集合。任意作品在 `crew.start` 前必先经 `openProjectForWork` 完成一次 `restoreWork`，后续编辑保存命中 `this.restored.has(workId)`，不会再次触发 `recoverProduction`。
  - 真实应用崩溃重启时，旧进程已退出，不存在旧进程内存中的在途 HTTP 回调与新进程 `recoverProduction` 并发写库。
  - `k6-publication.test.ts:445` 之所以触发异常，是因为 `replayScenario` 的 `h` 与 `host(p)` 的 `viewer` 各自持有独立 `CrewAppRuntime` 并并发打开同一 `p.root` 数据库；若 `viewer` 在 `h` 发出在途图请求后才首次打开作品，`viewer` 的 `app/runtime.ts:149` `recoverProduction` 会把 `h` 存活的 `model_request` 误判为崩溃遗留并改为 `unknown`，导致 `h` 回调里 `crew/tools/art/paint.ts:619` 的 `onRecord: () => request.deliver(...)` 抛 `conflict` 并回滚整个 `asset_candidate` 插入事务（表现为候选空、`candidateId=null`）。
- **稳定性**：S36 单独连跑 3 次全部通过（3/3，每次 ~1.9s），且新增的 `h.restart()` 后迟到候选保留、revision 3 发布不被覆盖、以及结构性改稿不误覆盖可玩发布断言均通过。

---

### 三、更新后的对账表

源码路径相对于 `packages/creator/src/`；A / P / B 分别为 `tests/unit/v8/k6-attempts.test.ts`、`k6-publication.test.ts`、`k3-board.test.ts`。

| 恢复项 | 实现位置 | 断言位置 | 仍缺项及归属卡 |
| --- | --- | --- | --- |
| C21 / S38 | `domain/assets/attempts/index.ts`、`app/handlers/sessions.ts` | A:19、336、376 | 端到端 UI 验收归 35 / 48 |
| S39 | `app/handlers/assets.ts`、`app/handlers/bible-assets.ts`、`domain/assets/store.ts`、`domain/decisions/index.ts`、`crew/workflow/asset-pool/adoption.ts`、`crew/tools/art/inspect.ts` | A:19（原图胜出、迟到 K1 过期回显、通用 `replaceUpload` 认领）、A:228（改画面胜出、迟到 K1 幂等回显与冲突拒绝）、A:614（通用 `adoptCandidate` 认领） | 返工批次执行与 UI 联调归 20 / 35 / 48 |
| R:610 / R:613 | `domain/assets/candidates.ts`、`domain/assets/references.ts`、`domain/bible/page.ts`、`app/handlers/bible-assets.ts` | A:376、481；B:416（含 `:643-658` 资料与引用联合读） | 重画范围/指定张数执行归 20；界面归 35 / 40 |
| C24 / B15 / S40 | `app/handlers/assets.ts`、`domain/publication/index.ts`、`project/player.ts` | P:93、168 | UI 验收归 35 / 40 / 48 |
| S41 | `crew/workflow/plan/review.ts`、`domain/assets/store.ts`、`app/handlers/bible-assets.ts` | P:168（占位试玩与门禁绑定）、P:604（画风变更标过期、保留既有发布、新画风造型重发并刷新门禁） | 流程轨回看「保留画面/重画范围」选择归 20；播放器 UI 归 40 / 47 |
| R:596 | `project/player.ts`、`project/publication.ts` | P:93（未发布章拒绝）、P:321（`:400-416` 指定第二可玩章 `ch-2` 正向加载、编译与 `playerStatus`） | 书库卡展开与分享入口归 27 / 30 / 40 |
| S36 / B11 | `crew/workflow/asset-pool/attempts.ts`、`domain/assets/attempts/index.ts`、`domain/publication/index.ts`、`app/handlers/external-sync.ts` | P:421（双改稿冻结输入、迟到仅留候选、重启保持、`:552-580` 结构性改稿不误覆盖旧发布） | K4 下游 `restart_new`/`finish_old` 返工选择归 20；端到端归 48 |
| S43 | `app/handlers/sessions.ts`、`app/handlers/external-sync.ts`、`app/handlers/bible-assets.ts` | A:481（候选/正式事件分离）、P:321（改句重编译、未采用候选不热换、正式换造型更新发布与热换资源） | 全屏播放器图层选图与原地刷新 UI 归 40 / 47 |
| C08 / R:608 | `crew/workflow/projection/index.ts`、`domain/board/index.ts`、`app/handlers/board.ts`、`app/runtime.ts` | B:29、166 | 单章重做/批量返工交互与看板 UI 归 20 / 33 |
| C17 / C18 / C20 / R:611 / R:612 | `domain/bible/page.ts`、`app/handlers/bible-assets.ts`、`domain/project/stores/bible-index.ts` | B:416（分卷、截至章防剧透、真实关系/冲突/证据/变化、地点基准与变体、世界大纲/时间线/伏笔/术语、真实使用位置联合验收） | 设定集 UI 与全链路验收归 40 / 47 |
| 分页与重建 | `domain/project/stores/sessions.ts`、`domain/project/schema/production.ts`、`domain/project/stores/bible-index.ts` | B:29、166、316、416（`:661-712` 素材分页尾页 `nextCursor: null` 与候选分页/跨组越界拒绝） | 无（后端契约与存储索引全部完成） |

---

### 四、验证命令末尾输出

1. **S36 连续 3 次复跑**（退出码 0）：
```text
=== S36 run 1 ===
 Test Files  1 passed (1)
      Tests  1 passed | 4 skipped (5)
=== S36 run 2 ===
 Test Files  1 passed (1)
      Tests  1 passed | 4 skipped (5)
=== S36 run 3 ===
 Test Files  1 passed (1)
      Tests  1 passed | 4 skipped (5)
```

2. **`NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k6-attempts.test.ts tests/unit/v8/k6-publication.test.ts tests/unit/v8/k3-board.test.ts`**（退出码 0）：
```text
 Test Files  3 passed (3)
      Tests  16 passed (16)
   Duration  4.64s (tests 83%, import 13%, transform 5%)
```

3. **`NL_REPLAY=strict pnpm check && pnpm build && pnpm check:boundaries`**（退出码 0）：
```text
$ vitest run
 Test Files  124 passed (124)
      Tests  1699 passed (1699)
   Duration  29.79s (tests 80%, import 17%, transform 2%)

$ pnpm --filter @novelive/desktop build
✓ built in 5.97s   (main)
✓ built in 232ms   (preload)
✓ built in 1.72s   (renderer)

$ node scripts/check-boundaries.mjs
  creator-unmapped-layer (hard)              0       0  OK
  package-dag (hard)                         0       0  OK
  creator-subdomain-index                   37      32  DOWN (-5)
  creator-cycle-static-edges                 0       0  OK
  creator-cycle-runtime-edges                0       0  OK
  creator-cycle-dynamic-edges                0       0  OK
  max-file-lines                             0       0  OK

```