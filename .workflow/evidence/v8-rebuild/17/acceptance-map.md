# 17：本机接手说明与恢复对账

基线 `69030a1d9e38edf187405eb78334f7da0a16bd4a`。`17.patch` 是停手时的工作树，89 个文件（+6,595 / −601）；SHA-256 `532be72fe6ad9ca075deb98794bff776a735a2568c9295604a803b193dccbb29`。干净基线索引 `git apply --check --cached`、`git diff --check` 通过。无 UI、apps、player 包或 .workflow 改动。未提交或推送。

`17-specialized.log` 前三段是你点名的 11/14 完整输出；末段是收到停手指令前 Dot 主会话已完成的 12/14 探测。当前补丁含这次试改和格式整理，不是 11/14 当时的字节快照。12/14 探测中 S36 通过，S43 及 C17 在新夹具中更早报「缺少会话对象，请从具体对象进入」。收到指令后只做导出和证据整理，不再改码或重跑。

## 三项定位

1. **S43，`k6-publication.test.ts:319`**：原夹具直接上传 `rin/coat/neutral`，未绑定已选画风的 `styleRef`，首章门禁不认可造型，实际报「章节尚未发布」。门禁见 `crew/workflow/plan/review.ts:65–76`。当前 `tests/fixtures/v8-k6.ts:48` 已试先正式采用 `main_visual`，再将其 `currentContent` 绑定到造型候选，但注册造型时缺少显式角色身份。下一步给候选传明确 `characterId: 'rin'`（查实际函数入参，或使用 `metadata.characterId` / 单角色 `depicts`）；保持正式采用与热换断言，不改发布门禁。
2. **C17 等，`k3-board.test.ts:416`**：同一无画风绑定的造型导致章节未生成已发布使用位置，范围查询报「当前阅读范围没有该图」。改同一共享造型夹具，确认 `@show` 确实发布且 `uses` 有 ch-1/scene/版本；不放宽范围过滤，不直接插入 use 行。当前试改与 S43 同时受显式角色身份阻塞。
3. **S36/B11，`k6-publication.test.ts:387`**：原来第二个 Creator 在旧图请求已在途后才首次开项目，`app/runtime.ts:149` 的恢复先处理了该在途请求；观察为候选列表空、`attempt.candidateId=null`。当前在 `crew.start` 前让 viewer 完成一次 `crew.overview`（:412）；12/14 探测此例单次通过。正式验收仍需在本机复跑，确认迟到图只保留候选、旧发布不能覆盖 revision 3。

## 对账表

下表源码路径相对于 `packages/creator/src/`；A/P/B 分别是 `tests/unit/v8/k6-attempts.test.ts`、`k6-publication.test.ts`、`k3-board.test.ts`。

| 恢复项 | 实现锚点 | 证据与缺口 |
|---|---|---|
| C21 / S38 | `domain/assets/attempts/index.ts`（createAttempt、transition、intervene），`app/handlers/sessions.ts` | A:18、222、262 通过：独立尝试、仅中止单图、未知回执不重发 |
| S39 | `app/handlers/assets.ts`（retry/proposeVisual），`domain/decisions/index.ts`，`crew/workflow/asset-pool/adoption.ts`，`crew/tools/art/inspect.ts` | A:18、147 通过。缺：迟到 K1 确认的回显语义、通用采用/上传入口是否与失败认领一致，未穷尽 |
| R:610 / R:613 | `domain/assets/candidates.ts`、`domain/assets/references.ts`、`domain/bible/page.ts` | A:262、367 通过；缺 B:416 范围内的资料/引用联合读验收 |
| C24 / B15 / S40 | `app/handlers/assets.ts`（skip/usePlaceholder），`domain/publication/index.ts`（publishChapter），`project/player.ts` | P:91、166 通过，选用占位真实解码、可选项跳过、必需项不虚报可玩 |
| S41 | `crew/workflow/plan/review.ts`、`domain/assets/store.ts` | P:166 通过；缺单独验画风变更导致依赖失效后的重发路径 |
| R:596 | `project/player.ts` | P:91 已验证范围缺件与不得误播；缺 P:319 指定第二个可玩章的正向验收 |
| S36 / B11 | `crew/workflow/asset-pool/attempts.ts`、`domain/assets/attempts/index.ts`、`domain/publication/index.ts` | P:387 在 11/14 中失败，12/14 单次通过；缺最终复跑与结构性改稿覆盖 |
| S43 | `app/handlers/sessions.ts`、`app/handlers/external-sync.ts`、`app/handlers/bible-assets.ts` | A:367 候选/正式事件区分通过；缺 P:319 真实播放器改句、造型热换 |
| C08 / R:608 | `crew/workflow/projection/index.ts`、`domain/board/index.ts`（chaptersPage）、`app/runtime.ts` | B:29、166 通过：500 章与重启从真实运行状态恢复 |
| C17 / C18 / C20 / R:611 / R:612 | `domain/bible/page.ts`、`app/handlers/bible-assets.ts` | 缺：B:416 的分卷、范围、关系、变体和使用位置联合验收 |
| 分页与重建 | `domain/project/stores/sessions.ts`、`domain/project/schema/production.ts`、`domain/project/stores/bible-index.ts` | B:29、166、316 通过；缺 B:416 素材与候选分页的最后断言 |

先前同路径 Creator 回归 138/138；类型检查及架构边界通过（实际子域 32、运行环 0）；Chromium + dev-bridge W4 回放通过，真实解码 Alice 候选和第二章失败图占位，第二章可播放且仍保留待处理事项。以上不是对最终补丁全量复跑。缺：最终 `pnpm check`、`pnpm build`、原生 Electron 两套、AppImage 打包/验证/解包。

扩展文件详见补丁头：新增 Creator handler/contract/domain 索引与表、尝试和发布生产路径、两处旧画面提议生产端、旧 overview 调用及真实 W2/W4/决策夹具；未改 UI 或播放器包。
