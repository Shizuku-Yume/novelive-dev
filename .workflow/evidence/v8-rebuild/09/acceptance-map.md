# 09 实现与验收对账

- 基线：`0949dc9d4269f43aacd732290401eb023ffc472f`（以 Slack 派单为准）。
- 产物：`09.patch` 仅含源码和相关测试，不含日志、构建产物、工作流目录或凭据。
- 范围：不改 `packages/ui`、`apps`、`packages/player`、`.workflow/` 或 57 的正则导入文件与导出。拆掉前端可调用的设定集手填文字命令，但不改 UI。
- 三个定向测试文件均走真实 Creator 命令注册表，模型使用录制回放。断电测试使用 SQLite 触发器在实写文件已落盘后打断清理，再从真实打开路径重开两次。没有解密或调用真实模型供应商。
- 组内合并声明和交付声明没有独立断言。命令、退出码和末段见 `09-checks.md`。

| 条目 | 实现（文件:行） | 断言（文件:行） |
|---|---|---|
| ObjectRef、InputRef、ContentRef、DecisionRef、候选组与发布引用 | `packages/creator/src/contract/refs.ts:219`、`packages/creator/src/contract/refs.ts:231`、`packages/creator/src/contract/refs.ts:211`、`packages/creator/src/contract/refs.ts:245`、`packages/creator/src/contract/refs.ts:260`、`packages/creator/src/contract/refs.ts:267` | `tests/unit/v8/seams.test.ts:147`、`tests/unit/v8/seams.test.ts:278` |
| Route、共同身份与真实会话接线 | `packages/creator/src/contract/routes.ts:50`、`packages/creator/src/app/handlers/sessions.ts:260`、`packages/creator/src/agent-runtime/runtime.ts:543` | `tests/unit/v8/seams.test.ts:259`、`tests/unit/v8/seams.test.ts:217` |
| 执行与模型请求两表：创建、受理、交付、中断、接续关联 | `packages/creator/src/domain/project/schema/execution.ts:7`、`packages/creator/src/domain/project/schema/execution.ts:27`、`packages/creator/src/domain/execution/executions.ts:173`、`packages/creator/src/domain/execution/requests.ts:79` | `tests/unit/v8/seams.test.ts:489`、`tests/unit/v8/seams.test.ts:306` |
| 模型 request_key：文本及图片；状态未知不自动重发 | `packages/creator/src/agent-runtime/runtime.ts:543`、`packages/creator/src/app/host/crew-bridge.ts:204`、`packages/creator/src/models/image/render.ts:223`、`packages/creator/src/crew/workflow/steps/paint.ts:67`、`packages/creator/src/crew/workflow/steps/inspect.ts:62` | `tests/unit/v8/seams.test.ts:180`、`tests/unit/agent-crew-w2-e2e.test.ts:1724` |
| 同事务记录修订、投影、文件意图与执行需求；文件→派发→事件；重开只补未完成 | `packages/creator/src/domain/project/tx.ts:17`、`packages/creator/src/domain/project/files.ts:127`、`packages/creator/src/domain/project/dispatch.ts:37`、`packages/creator/src/domain/project/recovery.ts:124` | `tests/unit/v8/seams.test.ts:338`、`tests/unit/v8/seams.test.ts:446` |
| C23：候选组、冻结画风和基准、逐图核对、全部采用或明确放弃才结束 | `packages/creator/src/crew/tools/art/paint.ts:389`、`packages/creator/src/domain/assets/candidates.ts:157`、`packages/creator/src/domain/assets/candidates.ts:255` | `tests/unit/v8/assets-formal.test.ts:233`、`tests/unit/v8/assets-formal.test.ts:449` |
| 监修采用、占位补图、换成我的图共用正式写入；文件、登记、当前引用与过期 | `packages/creator/src/domain/assets/store.ts:358`、`packages/creator/src/crew/tools/art/inspect.ts:192`、`packages/creator/src/crew/workflow/asset-pool/placeholder.ts:49`、`packages/creator/src/app/handlers/bible-assets.ts:283` | `tests/unit/v8/assets-formal.test.ts:718`、`tests/unit/v8/assets-formal.test.ts:449` |
| B13：参考资料不可采用、不发布、不清除过期 | `packages/creator/src/domain/assets/references.ts:28`、`packages/creator/src/domain/assets/store.ts:619` | `tests/unit/v8/assets-formal.test.ts:539`、`tests/unit/v8/assets-formal.test.ts:663` |
| S37：换基准图，旧差分保持过期 | `packages/creator/src/domain/assets/store.ts:210`、`packages/creator/src/domain/assets/store.ts:645` | `tests/unit/v8/assets-formal.test.ts:539`、`tests/unit/v8/assets-formal.test.ts:590` |
| B08、S35：文件读取期间跨作，写回原作品和对象 | `packages/creator/src/app/handlers/bible-assets.ts:297`、`packages/creator/src/domain/assets/references.ts:55` | `tests/unit/v8/assets-formal.test.ts:671` |
| R:600：09 负责的人物/设定参考上传；原书插图筛选是后续任务 | `packages/creator/src/domain/assets/references.ts:65` | `tests/unit/v8/assets-formal.test.ts:671` |
| R:612：地点基准、变体与参考分离；关系细节界面不在 09 | `packages/creator/src/app/handlers/bible-assets.ts:241`、`packages/creator/src/domain/assets/store.ts:216` | `tests/unit/v8/assets-formal.test.ts:539`、`tests/unit/v8/assets-formal.test.ts:643` |
| 编辑算法迁入 domain/script，保留 pending_action、线性会话和播放器读取；未触碰 UI 的 Ctrl+Z | `packages/creator/src/editor/revisions/editor.ts:22`、`packages/creator/src/domain/script/editor.ts:16`、`packages/creator/src/domain/project/schema/pending.ts:7` | `tests/unit/v8/no-history.test.ts:124`、`tests/unit/v8/no-history.test.ts:162`、`tests/unit/v8/assets-formal.test.ts:643` |
| 删历史表与旧指针、旧命令、撤销快照与分级、历史归档；不迁移旧工程 | `packages/creator/src/domain/project/schema/assets.ts:18`、`packages/creator/src/domain/project/schema/proposals.ts:10`、`packages/creator/src/domain/project/schema/index.ts:6` | `tests/unit/v8/no-history.test.ts:124`、`rg` 全包无匹配。 |
| 提交时冻结不可执行的文字差异或前后缩略图，不从当前内容重算 | `packages/creator/src/domain/script/editor.ts:90`、`packages/creator/src/domain/assets/store.ts:418`、`packages/creator/src/domain/project/stores/sessions.ts:350`、`packages/creator/src/crew/tools/script.ts:845` | `tests/unit/v8/no-history.test.ts:162`、`tests/unit/v8/no-history.test.ts:202`、`tests/unit/v8/assets-formal.test.ts:120` |
| 删除前端可调用的手填设定集文字入口；保留专业成员写入 | `packages/creator/src/app/host/bible.ts:16`、`packages/creator/src/app/handlers/bible-assets.ts:241` | `tests/unit/v8/no-history.test.ts:137`；按派单不修改 packages/ui 和 apps。 |

## 卡片原白名单外的 Creator 接线

按原线程补充授权，只处理旧机制删除及必要接线，不改 57：

- `packages/creator/src/app/command-errors.ts`
- `packages/creator/src/app/host/bible.ts`
- `packages/creator/src/app/host/crew-bridge.ts`
- `packages/creator/src/app/host/editor.ts`
- `packages/creator/src/app/manual-bible-write.ts`
- `packages/creator/src/app/runtime.ts`
- `packages/creator/src/app/services/event-projector.ts`
- `packages/creator/src/app/services/scheduler-events.ts`
- `packages/creator/src/bible/editing/patch-entry.ts`
- `packages/creator/src/bible/editing/patch.ts`
- `packages/creator/src/bible/patch/read.ts`
- `packages/creator/src/bible/staleness/index.ts`
- `packages/creator/src/crew/roles/prompts-embedded.ts`
- `packages/creator/src/crew/roles/prompts/producer.md`
- `packages/creator/src/crew/roles/registry.ts`
- `packages/creator/src/crew/workflow/steps/helpers.ts`
- `packages/creator/src/crew/workflow/steps/inspect.ts`
- `packages/creator/src/crew/workflow/steps/paint.ts`
- `packages/creator/src/domain/project/files.ts`
- `packages/creator/src/domain/project/index.ts`
- `packages/creator/src/domain/project/recovery.ts`
- `packages/creator/src/domain/project/types.ts`
- `packages/creator/src/editor/rules/index.ts`
- `packages/creator/src/editor/rules/settings.ts`
- `packages/creator/src/models/image/render.ts`
- `packages/creator/src/project/library.ts`
