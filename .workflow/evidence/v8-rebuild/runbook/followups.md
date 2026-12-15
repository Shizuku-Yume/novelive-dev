# v8-rebuild followups（minor，不阻塞落地）

- 01 · `scripts/check-boundaries.mjs:236-241`：把 `./normal.test` 这种「解析到生产目录 index」的说明符当成测试文件拒绝；应先按解析后的文件名判断。
- 01 · `packages/creator/src/import/wizard/omitted-source.ts:1-11`：旧路径的转发模块，迁移两个 bootstrap 调用方后删除。
- 01 · `models/image/error.ts:3`：多出一条 infra → contract 的类型边；把 `ImageResult` 一起移过去即可去掉（03 去重后复查）。
- 01 · config 三份 schema 与 contract 重复（约 740 行）：已转给 03 处理（inbox 03-dedupe-config-schema）。
- [05] packages/ui/src/kit/controls/TextInput.module.css:1 — 输入框材质当前沿用 0.2.0 D-02 下沉灰底，与 v8 原型白色抬起底存在差异（design-review m1），待确认统一口径。
- [05] packages/ui/src/kit/layout/ScrollArea.tsx:1 — 滚动容器 16px 上下渐隐与完整版面原语归任务 06 落地（design-review m8）。
- 06 · 独立视觉复核的 minor 已全部并入返工任务 54，不单独跟踪。
- G1 · M3 成员行只显示状态分类（`features/studio/Crew.tsx:26-32`），没有当前动作：需要 creator 提供可以直接本地化的当前动作投影（`app/handlers/crew.ts:67-73`、`agent-runtime/runtime.ts:363-369`）。由 33 实现会话面板时一并做。
- G1 · m1 `scripts/check-boundaries.mjs` 不对照 creator `package.json` 的 `exports` 检查 desktop 的子路径；47 精简门禁时补上。
- G1 · m2 stylelint 的 kit 内部选择器保护只识别枚举的类名（如 `shell/TitleBar.module.css:34-36` 的 `.restore svg` 没报）；尺寸规则没覆盖逻辑方向属性。归 47。
- G1 · m3 `check-ui-components.mjs` 的 kit contract 导入检查按整条声明的 `isTypeOnly` 判断，行内 `type` 导入会误报，`ImportTypeNode` 漏查。归 47。
- G1 · m4 边界脚本里的动态导入、生产代码导入测试两条独立硬规则和退役的 `pages`、`components` 分类统计，按 47 的终态规则表精简。
- G1 · m5 `TileActions`、`TileGrid` 共用 `Tile.module.css`，`OverlayScrollbar` 与 `ScrollArea` 共用模块，应按原语拆开样式文件。归 47。
- 56 · `/queue` 是 56 为制作槽入口和 B3 跨页返回加的最简队列页（`features/queue/QueuePage.tsx`）；33 按原型整页替换，并保留 `production-queue-page` 的返回与滚动断言。
- 56 · 「制作台」行常驻浅灰底（`features/studio/Crew.module.css:30`），33 接入 `/studio` 后改由 `SlidingIndicator` 表示选中。
- 55 · `infra/config/index.ts` 的 `applyReplacements` 对编译失败的正则直接跳过（从 contract 原样搬来）；如果规则在保存时已经校验，47 精简时删掉这层 catch。
- 58 · `agent-runtime/session/index.ts` 从原文读取、搜索工具结果中提取出处时，把 `citation` 当作可选，标题缺省时用「原文」；12 之后这两个工具总会带结构化出处，47 精简时去掉这两处可选。
- 13 · 改画面提案必须带 `failedAttemptId + planRevision`，缺少时 13 直接拒绝。现有的产生端（`crew/workflow/asset-pool/adoption.ts:82`、`crew/tools/art/inspect.ts:384`）还没补齐这两个字段，归 K6 任务（20/22）补上，补完之前这类提案会被拒绝。
- 13 · 默认宿主没有接供应方的查单接口（`verifyModelRequest` 只能注入）。请求状态不明时一律等人明确重试；接入真实查单归后续模型接入任务。
- G2 · m1 会话消息已提交、还没派发时断电，重启后执行停在 `queued`，`task_kind=NULL`，不会接续（`app/handlers/sessions.ts:683-705`、`domain/project/recovery.ts:120-125`）。需要按原执行和消息身份恢复派发需求，归 48 的断电恢复。
- G2 · m2 占位已正式提交、发布还没写入时断电，重开或再次处理都不会补发布（`app/handlers/assets.ts:102-117`、`app/runtime.ts:140-158`）。需要在认领与写入的事务里持久化「待完成的发布与回执」，归 48 的断电恢复。
- 22：R:603 只核对了 Desktop About IPC 的静态契约；R:624 只验了 Creator 的播放默认值。播放行为和设置跨屏生效留给 42、47 验收。
- 20：对账表标「缺」的项：跨屏从当前句开始、暂停或停止播放器、前端分屏、停止正在生成的改写、标记提案的完整操作链（归 33、35、47、48）；插图取舍与已有制作记录下的目录重排、参与范围变更的组合没有单独覆盖（归 G3）。
- 33：对账表标「缺」的项：导出、播放器、造型的跨屏操作，鼠标拖动调序（归 35、37、47、G3）。

### 42 发现的 creator 契约缺口（dot3 实查）
1. `crew.roleSettings.get` 必须传 `workId`，书库无作品时全局设置页拿不到工具目录和内置提示。
2. 编剧预设不含备料工具字段，只能通过全局编剧工具权限单独设置。
3. 作品级角色覆写只接受普通模型绑定，快速模型目前只能全局设置。
4. 全局快速模型绑定经 `config.update` 按键合并，不接受 `null`，无法单项清空以恢复「沿用常规模型」（作品级可清空）。
5. `writer.presets` 对作品只返回生效 `selectedId`，无法区分「显式选中当前全局默认」与「未覆盖（跟随全局）」。

### 40 发现的 creator 契约缺口（dot4 实查）
1. `editor.applyDraft` 提交剧本文字/表情改动并生成新发布后未广播 `chapter.changed`，正在播放的窗口不会收到热更事件。
2. 换表情与删句经 `editor.applyDraft` 会被 `text` 发布策略当成结构变化拦截，旧可玩发布不动（40 实测记录）。
