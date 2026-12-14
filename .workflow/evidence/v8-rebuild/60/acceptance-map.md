# v8-rebuild 60 · G2 会话与目录

基线 `Shizuku-Yume/novelive-dev` 的 `4957a55b9dc2ae92f5d9a9cffc4510638f1c6486`。四组复现都先在产品基线上失败，修复后 4/4。任务卡整串命令退出 0：全量 1702/1702，四文件 32/32。另跑的无头 Electron 在创建本地套接字时被拒，未进入窗口。

## 对账

行号按应用补丁后的源码。下文 `C` = `packages/creator/src`，`K1` = `tests/unit/v8/k1-outline.test.ts`，`K2` = `tests/unit/v8/k2-sessions.test.ts`，`K3` = `tests/unit/v8/k3-source.test.ts`。

| 项 | 实现 | 实际路径与断言 |
| --- | --- | --- |
| B8 连续合章 | `C/import/bootstrap/layout.ts:255–304,344–363` 按原段收集本轮映射，复用 `C/domain/outline/write.ts:30–69` 归并历史后继。仅前移且没有会话的章参与换号，但不占用新章地址。事务在 `C/import/bootstrap/revise-project.ts:146–167`；无后继报错在 `C/domain/sessions/anchors.ts:207–222`。 | `K1:200–266,275–284`：六章 TXT 用 import.file 建档，取第三章第二段发给编剧。两次 import.revise 后，原会话和出处均从 ch0003 到 ch0002 再到 ch0001，原会话 ID、标题与旧章名不变，ch0002 此时是原第四章。末章两次移位也跟随。姊妹用例 `K3:807–841` 无后继时报 not_found，不新建。 |
| B8 回滚 | 同一事务内写后继与原段位置，复用上述归并逻辑。 | `K1:268–275`：第二次合章原段已移到第一章时，SQLite 触发器中断写入，旧会话和引用仍在第二章；撤掉触发器再执行。 |
| M1 插话、追问 | `C/app/handlers/sessions.ts:646,683–724` 保存消息、消费草稿并记录执行身份；`C/domain/project/tx.ts:21–37` 提交后调用 emit，`C/app/handlers/sessions.ts:725–758` 只向原本运行的这一轮派发，再发事件。 | `K2:919–958,989–1049`：在真实注册表入口读取同一 SQLite 连接，继续调用原方法。auto、steer、follow_up 的 isTransaction 都为 false；核对执行身份、消息时机和实际模型请求顺序。`K2:959–988`：延迟外键使两次 COMMIT 失败，原草稿及历史不变，派发数为 0。 |
| M2 唯一资料员会话 | `C/domain/source/layout.ts:167–186` 用当前原段位置联查原段表的唯一 import_id；`C/project/series/crew-seed.ts:129–144`、`C/import/bootstrap/crew-bootstrap.ts:522–531` 建档，`C/project/series/join.ts:112–152` 先写原段再建档。资料整理与默认定位在 `C/crew/workflow/steps/check.ts:90–97`、`C/crew/workflow/steps/helpers.ts:90–103`、`C/crew/workflow/scheduler.ts:203–208`。手动入口 `C/domain/sessions/anchors.ts:93–98` 拒绝不匹配的锚点。 | `K1:288–313`：从 sourcePage 取真实 importId，打开返回 created:false，启动资料整理后同一会话内有成员回复，错误锚点报 not_found，只有一条导入会话。`K3:133–140,562–602` 覆盖真实锚点读取与加入系列。`tests/unit/agent-crew-w2-e2e.test.ts:643–653,1633–1639`、`tests/unit/m4-import-wizard.test.ts:821–837` 对照原段表与建档会话。 |
| M3 口头批准 | `C/domain/decisions/oral.ts:108–122` 用 workId、proposalId 读取已认领选择，只有未认领才读草稿。沿用 `C/domain/decisions/index.ts:83–102` 的绑定和冲突校验，`C/app/handlers/decisions.ts:233–251` 回显原消息。 | `K1:316–350`：保存 ch-1 改名「雾中庭院」，同会话同提案连发两次「确认」。核对草稿已清、两次返回完全相同、选择和回执未变、目录未重写、决定只有一行；改发「拒绝」仍报 proposal_conflict。 |

## 复现及检查输出

Node 24.22.3，pnpm 12.21.0；严格回放及本地离线录制，未访问真实模型或解密资料。图像用例使用 Mesa Lavapipe 软件 Vulkan。

最初先写断言，再跑 `NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k1-outline.test.ts tests/unit/v8/k2-sessions.test.ts -t 'G2 |R:620'`，退出 1。B8 实际 ch0002、预期 ch0001；M1 入口实测 steer、steer、followUp 三次均在事务内；M2 实际 created:true 并产生新 sessionId；M3 第二次确认报「此提案已按另一项选择处理」。

```text
 Test Files  2 failed (2)
      Tests  4 failed | 3 passed | 16 skipped (23)
   Duration  4.47s (transform 51%, import 27%, tests 22%)
```

再用最终测试单独复核。下列 ROOT 分别指只叠加本补丁 tests 改动的基线副本和修复目录。基线退出 1，M1 还观察到两次回滚的消息已提前入队；修复后退出 0。19 项未运行是本次名称筛选所致，后续四文件命令未筛选。

```sh
NL_REPLAY=strict node node_modules/vitest/vitest.mjs run --root "$ROOT" tests/unit/v8/k1-outline.test.ts tests/unit/v8/k2-sessions.test.ts -t 'G2 (B8|M2|M3)|R:620 实际'
```
```text
 Test Files  2 failed (2)
      Tests  4 failed | 19 skipped (23)
   Duration  4.76s (transform 61%, import 27%, tests 12%)

 Test Files  2 passed (2)
      Tests  4 passed | 19 skipped (23)
   Duration  2.88s (import 45%, tests 40%, transform 16%)
```

任务卡要求的连续命令，四段退出码依次为 0、0、0、0：

```sh
NL_REPLAY=strict pnpm check && pnpm build && pnpm check:boundaries && NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k2-sessions.test.ts tests/unit/v8/k3-source.test.ts tests/unit/v8/k1-outline.test.ts tests/unit/v8/seams.test.ts
```
```text
Checked 1061 files in 492ms. No fixes applied.
Found 92 warnings.
Found 31 infos.
 Test Files  124 passed (124)
      Tests  1702 passed (1702)
   Duration  61.31s (tests 71%, import 24%, transform 4%)

../../apps/desktop/out/renderer/assets/index-1SzI_3pi.css   218.19 kB
../../apps/desktop/out/renderer/assets/index-BfNuDDK8.js  1,686.14 kB
✓ built in 2.53s

  creator-subdomain-index                   37      32  DOWN (-5)
  creator-cycle-static-edges                 0       0  OK
  creator-cycle-runtime-edges                0       0  OK
  creator-cycle-dynamic-edges                0       0  OK
  ui-cycle-runtime-edges                     0       0  OK
  ui-cycle-all-edges                         0       0  OK
  max-file-lines                             0       0  OK

 Test Files  4 passed (4)
      Tests  32 passed (32)
   Duration  7.73s (tests 65%, import 25%, transform 10%)
```

连同两处扩展测试另跑，退出 0：
```sh
NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/{k1-outline,k2-sessions,k3-source,seams}.test.ts tests/unit/{m4-import-wizard,agent-crew-w2-e2e}.test.ts
```
```text
 Test Files  6 passed (6)
      Tests  66 passed (66)
   Duration  10.07s (tests 65%, import 22%, transform 12%)
```

`xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts` 退出 1；原生流程复跑同样退出 1，首个窗口未能启动。需在允许本地 Unix 套接字的环境复测桌面交互。
```text
Error: electron.launch: Process failed to launch!
[97:1215/070011.926796:FATAL:chrome/browser/process_singleton_posix.cc:319] Check failed: . socket() failed: Operation not permitted (1)
  4 failed
    tests/e2e-v8/kit.spec.ts:90:1 › kit controls: every primitive is interactive
    tests/e2e-v8/shell.spec.ts:13:2 › 真实入口：两步欢迎、书库和通知（no-preference）
    tests/e2e-v8/shell.spec.ts:13:2 › 真实入口：两步欢迎、书库和通知（reduce）
    tests/e2e-v8/shell.spec.ts:161:1 › 真实工程：创建系列及多卷，打开会话宿主，Esc 按层返回
  15 did not run
```

## 文件范围和交接

原线程补充放行的 7 个文件仅改 M2：
- `C/crew/workflow/steps/check.ts`、`C/crew/workflow/steps/helpers.ts`、`C/crew/workflow/scheduler.ts`：资料员导入锚点；scheduler 仅补传 project，helpers 未改 59 的会话查找段。
- `C/project/series/join.ts`：调整原段索引与建档顺序。
- `tests/unit/agent-crew-w2-e2e.test.ts`、`tests/unit/m4-import-wizard.test.ts`：旧 workId 断言改为对照原段表真实 importId。
- `tests/fixtures/crew-decisions.ts:256–268`：按已有章节与段号建立真实原段索引。

未动 UI、apps、player、.workflow 或 59 的业务逻辑。范围外发现：`apps/desktop/src/main/notifications/deep-links.ts:149–154` 的准备失败通知仍拼出 import + snapshot.workId。若将它直接交给 session.open，会被拒绝；应由通知入口取真实导入身份，未在本单改动或验证该界面。G2 小写 m1 的断电恢复不在本次大写 M1 的派发顺序变更内。

`git diff --binary 4957a55b9dc2ae92f5d9a9cffc4510638f1c6486 > 60.patch`，19 个文件。独立基线索引的 `git apply --cached --check`、工作树 `git apply --reverse --check` 以及 `git diff --check` 均退出 0。未推仓。

补丁 SHA-256：`3061cf3de09b76280d78e0bb07be38fbe0be9a09d00b385e9756aae8b43589e7`。
