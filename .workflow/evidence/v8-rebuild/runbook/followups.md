# v8-rebuild followups（minor，不阻塞落地）

- 01 · `scripts/check-boundaries.mjs:236-241`：把 `./normal.test` 这种「解析到生产目录 index」的说明符当成测试文件拒绝；应先按解析后的文件名判断。
- 01 · `packages/creator/src/import/wizard/omitted-source.ts:1-11`：旧路径的转发模块，迁移两个 bootstrap 调用方后删除。
- 01 · `models/image/error.ts:3`：多出一条 infra → contract 的类型边；把 `ImageResult` 一起移过去即可去掉（03 去重后复查）。
- 01 · config 三份 schema 与 contract 重复（约 740 行）：已转给 03 处理（inbox 03-dedupe-config-schema）。
- [05] packages/ui/src/kit/controls/TextInput.module.css:1 — 输入框材质当前沿用 0.2.0 D-02 下沉灰底，与 v8 原型白色抬起底存在差异（design-review m1），待确认统一口径。
- [05] packages/ui/src/kit/layout/ScrollArea.tsx:1 — 滚动容器 16px 上下渐隐与完整版面原语归任务 06 落地（design-review m8）。
- 06 · 独立视觉复核的 minor 已全部并入返工任务 54，不单独跟踪。
