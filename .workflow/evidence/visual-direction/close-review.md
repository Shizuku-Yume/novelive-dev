# visual-direction 收尾审查（oracle，effort close 模式，2026-12-07）

范围：base 0773c093 → visual-direction-main a2693344。结论 blocked，3 项阻塞，由任务 11-14 处理。

**不建议收口：有 3 项规格缺口。** 两笔门禁后提交的留边改动和磁带重定基未发现阻塞问题。

### 阻塞

1. **作品包仍会带出向导上传的原图；W6 的样本回退也有缺口。** 向导把原始字节写进 `source/references/visual-NN.*`（`packages/creator/src/import/wizard/index.ts:1166,1194`）。定稿只复制并改写引用，不移走源文件；勾选「包含原文」后，导出器仍会打包该路径（`packages/format/src/package/codec/export.ts:187`、`packages/format/src/package/contract.ts:131-142`），违反规格第 62 行。另外，「用原图」模式允许零确认样本入库，绑定时却只追加已确认样本；这样导入新工程后只剩描述（`packages/creator/src/style-library/commands.ts:449-467`、`packages/creator/src/pipeline/art/style-binding.ts:135-139`）。现有 W6 测试预置了样本，只走到 `productionBible`，没验证导入后发出的出图请求（`tests/unit/work-style-binding.test.ts:611-686`）。最小修复（M）：在打包边界排除向导上传原图，同时保证原图模式保有已确认的可携带样本；用勾选「包含原文」的导出回环验证包内无原图、重导后出图请求带样本与描述。
2. **主视觉画出来了，但封面和作品主色都没接上。** 画风定稿会出图，结果只落盘并进入制作快照（`packages/creator/src/pipeline/art/visual-workbench.ts:450-485`、`packages/creator/src/project/production/session.ts:865-875`）；书库仍无条件渲染 `GradientCover`（`packages/ui/src/pages/library/LibraryPage.tsx:395-397`），主色只有手动写入路径（`packages/ui/src/pages/work/WorkSettings.tsx:364-379`）。这不是画风选择的问题，而是规格第 35 行明定的两个消费者没接线。最小修复（M）：接通书库封面与默认主色，保留创作者手动设置的主色。
3. **插图人物参考只覆盖主要角色。** 综合与工作台的裁切入口都先按 `major` 和首次出场章筛人（`packages/creator/src/project/production/preparation.ts:214-220`、`packages/creator/src/project/production/session.ts:1581-1586`）；框选校验会丢弃名单外的 ID（`packages/creator/src/import/wizard/illustration-crops.ts:329-341`）。因此多人插图里的已知非主要角色无法获得裁图，上传图只认得这类角色时也可能被当成画风图。最小修复（M）：裁切名单与工作台入卡规则分开，用「主要角色＋非主要角色」同图验证裁图、外形来源和上传分类。

### 验收与集成

- **W1、W2、W3、W7 有据。** 真 Electron 的建库和 Re0 流程见 `task10/w2/README.md:22-55`；W1 改标签和停止续跑由真实 Electron 的合成回放补证（`tests/e2e/style-library.spec.ts:229-418`）。W3 按所有者 12 月 7 日判定通过；`frame-fix/` 另证两次均产出林夏立绘，三张中两张通过取景检查。W7 真跑是在首章已停下后关开关，不能单独证明「首章从不进入待确认」；这条由发布调度测试补足（`tests/unit/visual-workbench-scheduling.test.ts:303-330`）。
- **W4、W5、W8 可承接到 `a2693344`。** W4 的任务 01 检查与门禁后严格检查覆盖提示词和参考图；W5 两行逐字段比对只有 `key` 改变，真实响应与 `reqHash` 未变，符合磁带 README；这是历史真实判分加当前解析回放，不是用占位图重新判分。W8 据已提供的 `NL_REPLAY=strict pnpm check`：194 文件、2459 通过。**W6 部分有据，未通过完整验收**，见阻塞 1。本次未运行测试或构建。
- 工作台路由、首章放行和逐角色派图已接线（`packages/ui/src/main.tsx:116-123`、`packages/creator/src/project/production/session.ts:943-963`、`packages/creator/src/scheduler/chapter/draw-dispatch.ts:64-114`）；应用级画风库也已接到运行时和向导绑定（`packages/creator/src/runtime.ts:1086`、`packages/creator/src/project/production/session.ts:1978-1988`）。
- **留边重试正确。** 同轮失败将 `spriteFrameIssue` 转为技术重试提示；跨运行由调度器传恢复标记，`paint` 用同一句初始化技术提示。两路均经 `compileImagePrompt` 发给图片模型，旧中文错误仍用于调度分类，没有调用方依赖旧英文句（`packages/creator/src/scheduler/chapter/pump.ts:95-109`、`packages/creator/src/pipeline/art/paint.ts:148-173,287-293,362-368,421-428`）。

### 次要（S）

`docs/visuals.md:29,88` 仍说插图进入旧确认点、主视觉会影响后续参考；`docs/bible.md:42` 把综合阶段就写入的外貌字段说成定稿时才写；`docs/ux.md:24` 和 `docs/creation-pipeline.md:34` 的左栏描述漏掉后出场主要角色。`docs/work-format.md:210,235` 的导出承诺随阻塞 1 一并校准。

Review: blocked (base 0773c093)