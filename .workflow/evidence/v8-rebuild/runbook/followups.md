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
