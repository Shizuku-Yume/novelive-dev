# 评审记录 — task 06 视觉设定工作台后台

**评审人：** r1-reviewer（只读评审 worker）
**方式：** 通读修复后的全部代码路径；实跑迁移测试（m1a-project-schema 11/11）、reopen-gate 集成（7/7）、全部工作台套件（7 个文件 69/69）；直接扫描 cassette jsonl 复核磁带卫生；比对断言改动量。三份修复 worker 的报告均复核为属实，无虚假声明。

## 结论：pass — 无 blocker、无 should-fix

首轮 16 条 findings 加 v5 迁移哨兵说明全部可验证地修复；修复轮新代码（样本分层、廉价探针、事务、迁移锚点、确认对话框、磁带重录）经得起直接评审。

## 首轮 findings #1–#16：全部修复或正确了结

- **#1 画样本分层** — 完整修复：`drawStyleSampleBatch`（visual-workbench.ts）带版本化路径、角色轮换、备注/身份参考处理；无参考分支启动它；redraw 按 `cardId==='style'` 分支；定稿选择经 `chooseStyleSample` 写入 `bible/style.json`（`source.kind 'sample'`）；恢复只动指针；集成测试钉住整个回路。
- **#2 redraw 错误上浮** — 快照组带 `error` 字段 + `lastRedrawError` 持久到下次重画；中止从不上浮。
- **#3 造型覆盖** — 第 4 参造型清单 diff + `invalid_config`；`installCostumeCandidate` 空版本抛错。
- **#4 重启探针** — 顺序正确（探针先于重跑决策），`queue.start` 幂等；集成测试证明零成本恢复。
- **#5/#6/#7/#10/#11/#13/#14/#16** — UI 侧全部修复：死检测移除、ExecutionActions 推导正确、`mattingUnavailable` 彻底清除（契约+UI+文档+fixture）、ConfirmDialog 四语齐全、无强制跳转、epub 单轮、测试文件改名 `ui-visual-workbench.test.ts`（8 个真实测试）、ImportPage 死参数移除。
- **#8** — 正确了结为契约修订交接项（contract.md Revision (fx-ui) §2），无 queue-row schema 变更无法实现——最小移植的正确取舍。
- **#9** — memo 键改为 `path:mtimeMs:size`。
- **#12** — 精确错误码 `visual_style_not_final`/`invalid_config`。
- **#15** — `addCandidateVersion` 用 `BEGIN IMMEDIATE`/COMMIT/ROLLBACK；无外层事务嵌套风险。
- **#16** — 四处过时注释重写。
- **v5 迁移哨兵** — 修复且经实证：探针改为按 `needs_attention` CHECK 匹配，真实旧库绝不误匹配，回滚的现库必匹配；新增的真实 pre-v5 测试通过（11/11）。

## 新代码风险评审：无 blocker、无 should-fix

重复启动竞争、版本分配间隙、series-scope 正确性等均复核：版本化路径 + 事务串行化使双版本不可能，最坏情况仅留无引用的孤儿文件（外观层面）。

## Nits（3，均不阻塞）

1. `production-wire-commands.test.ts:169` 的 `expect.stringMatching(/./)` 自 HEAD 沿用，新世界有确定性答案，建议落实钉死（沿用既有宽松，非本任务引入）。
2. `08-workbench-ui.md` 的 Files 清单仍写旧测试文件名 `ui-confirm-visual-errors.test.ts`（现为 `ui-visual-workbench.test.ts`）——已留待 08 实现者知悉。
3. sample-batch 与 refill 的重叠窗口：并发也只是各画各的版本， correctness 无害，但单次点击窗口可能烧 2× 出图预算，建议对 `(style, sample)` 键扩展 `regenerating` 护栏。

**裁定：pass。**
