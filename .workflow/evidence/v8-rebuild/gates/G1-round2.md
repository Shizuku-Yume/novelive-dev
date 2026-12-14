# G1 第 2 轮

## 1. 结论

**暂不放行 09。** B2、B3、B4、B6 已修，B1、B5 部分修复，仍有两项原 blocking 未闭环。未发现独立于原六项的新 blocking。

本轮只核对 `07af8627..b3002955` 的修复差异及直接关联的验收依据。沿用 55、56 的本机通过回执，未重跑完整套件或 Electron。

## 2. B1–B6 逐条对照表

| 条目 | 结论 | 依据与证据 | 实际执行的窄范围检查 |
|---|---|---|---|
| B1 contract 叶子职责 | **部分** | 规格 229–230、253；55 验收第 13 行。异常转换已移至 `packages/creator/src/app/command-errors.ts:232,385`，真实出口为 `app/runtime.ts:299`、`entry.ts:245`；替换执行已移至 `infra/config/index.ts:15-30`。但契约仍承担导入规则的业务转换，见下文。 | `rg -n 'instanceof\|AgentRuntimeError\|DomainProjectError\|DomainScriptError' packages/creator/src/contract` 无命中；另用 `rg` 核对 `parseImportedRegexRules`、`replaceAll`、`rules.push` 及出口。 |
| B2 公共枚举唯一性 | **已修** | 规格 229–230；55 验收第 14 行。`packages/creator/src/domain/project/types.ts:1-34` 统一引用 `contract/refs.ts:59-100`、`contract/sessions.ts:26-55`；`domain/project/schema/sessions.ts:14-20`、`work.ts:14`、`proposals.ts:16-17`、`usage.ts:13`、`workflow.ts:24` 直接取契约数组。`tests/unit/agent-crew-contract.test.ts:384-433` 覆盖对象身份、IPC 校验和建表约束。 | `git diff 07af8627..b3002955 -- packages/creator/src/domain/project/types.ts`；`rg -n 'contract/refs\|contract/sessions\|sqlList' packages/creator/src/domain/project/{types.ts,schema}`。 |
| B3 跨页返回与滚动恢复 | **已修** | 规格 33、265–269、351；56 验收第 27 行。`packages/ui/src/features/queue/QueuePage.tsx:6-10,30-35` 登记父页及返回按钮；`main.tsx:85-106` 接线；`shell/V8Shell.tsx:81-96,187-192` 两个入口均执行 `go(parent)`；`shell/navigation.ts:9-50` 按内容分区恢复位置。`tests/e2e-v8/shell.spec.ts:244-261,299-314` 保留跨页及同页会话断言。 | `rg -n 'parent:\|onBack=\|go\(parent\)\|ResizeObserver\|beforeSelection\|openQueue\|savedScroll'` 核对上述实现与测试。 |
| B4 小窗成员滚动 | **已修** | 规格 32、37–38；56 验收第 28 行。`packages/ui/src/features/studio/Crew.tsx:48-93` 将成员放入 `ScrollArea`；`Crew.module.css:1-7,33-36`、`shell/V8Shell.module.css:68-77,144-146` 允许中部收缩、固定底部。`tests/e2e-v8/shell.spec.ts:263-289` 使用真实双卷工程，在 700×500 验证成员滚动、制作槽及主题完整可见且位置不变。 | `rg -n 'crewScroll\|fixedFooter\|toBeInViewport' tests/e2e-v8/shell.spec.ts`。 |
| B5 固定尺寸与门禁 | **部分** | 规格 300、328–333；56 验收第 29 行。原报告点名的五个文件均已改用 Token 或语义尺寸，旧例均能被新规则拦截。但 `scripts/check-ui-components.mjs:255,372-378` 仍漏掉仓库已有的固定尺寸写法，且 `kit/feedback/Modal.tsx:12-23,34-35` 保留旧数字入口，见下文。 | 用 `node --input-type=module` 对两个提交的原文件调用 `jsxViolations`；另执行 `node scripts/check-ui-components.mjs packages/ui/src/dev/KitCompositeViews.tsx packages/ui/src/kit/feedback/Skeleton.tsx` 和针对 `hooks/useRegenerate.tsx` 的同一命令。 |
| B6 已选候选键盘焦点 | **已修** | 规格 341–342；56 验收第 30 行。`packages/ui/src/kit/compare/CandidateCompare.module.css:206-214` 将按钮焦点环与图片选中描边分离。`tests/e2e-v8/kit.spec.ts:1715-1752` 对已有 `cand-1` 执行 Tab、Shift+Tab，验证按钮焦点变化、两层描边间距以及图片选中描边不变。 | `rg -n 'focus-visible\|aria-pressed\|Shift\+Tab\|focused\.\|outline.paint' packages/ui/src/kit/compare/CandidateCompare.module.css tests/e2e-v8/kit.spec.ts`。 |

### B1 遗留：契约仍处理外部正则规则的业务转换

**依据：** 规格 229–230 行；`.workflow/done/v8-rebuild/55-g1-contract-leaf.md:13` 明确要求该契约只留规则结构与校验。

**位置与复现：** `packages/creator/src/contract/config-replacements.ts:121-218` 的 `parseImportedRegexRules` 仍然：

- 按 SillyTavern 的 `promptOnly`、`placement` 决定哪些规则应跳过（141–159 行）。
- 将外部替换语法 `{{match}}` 改写成 `$&`（183–192 行）。
- 转换启用状态并组装 `WriterReplacement`（202–215 行）。

`packages/creator/src/contract/index.ts:23-28` 仍公开导出该转换函数，`packages/creator/src/config/index.ts:18-23` 仍从契约取得它。上述静态职责直接通过仓库源码即可复现，不是正则是否合法的校验。

**修正方向：** 将外部格式识别、规则筛选与转换移至配置能力，契约仅保留规则类型和校验器。无需改变导入规则的语义。**S**

### B5 遗留：固定尺寸仍可绕过门禁

**依据：** 规格 300、329–331 行；`.workflow/done/v8-rebuild/56-shell-visual-g1-ui.md:29` 要求覆盖 JSX 写死的版面尺寸及 kit 固定样式，并使用语义尺寸变体。

**位置与复现：**

- `scripts/check-ui-components.mjs:255,374-378` 仅对 `Modal|Dialog|Drawer|Details` 的尺寸属性执行检查。`packages/ui/src/kit/feedback/Skeleton.tsx:14-15,27` 仍将调用方宽高直接写入 DOM。
- 对修复前真实 `packages/ui/src/features/library/Library.tsx:108` 的 `<Skeleton height={120} />` 调用新 `jsxViolations`，实测返回 `[]`。当前 `packages/ui/src/dev/KitCompositeViews.tsx:1001-1003` 也有 `height={16}`、`height={14}` 和非例外百分比宽度；对该文件和 `Skeleton.tsx` 联合执行新门禁，实测退出 **0**。
- `packages/ui/src/kit/feedback/Modal.tsx:12-23,34-35` 新增 `legacySizes` 和废弃的数字 `width` 入口。`packages/ui/src/hooks/useRegenerate.tsx:308,360,391` 仍使用这三个数字档位。对该文件单独执行门禁，实测三个 `width` 均被报告；默认扫描范围 `scripts/check-ui-components.mjs:13,629-638` 不包含 `hooks`。

**修正方向：** 让 `Skeleton` 的固定尺寸同样经过 Token 和门禁；将现有 Modal 数字调用迁到 `size`，删除 `legacySizes` 与数字入口。用上述仓库原例补足覆盖，不扩大到实测滚动或拖动几何。**S**

## 3. 新 blocking

无。

`/queue` 不属于空占位页：`packages/ui/src/features/queue/api.ts:3-6` 调用真实 `crew.queue`，`useProductionQueue.ts:12-39` 读取并订阅快照，`QueueProvider.tsx:14-17` 共享数据，`QueuePage.tsx:37-65` 展示占槽作品、队列条目及空态。页面和业务访问均位于 queue feature 内，符合规格 349–351、390 行及 08 验收第 16、18 行。未提前要求任务 33 的完整队列交互。

## 4. Minor

本轮修复差异未发现需要新增登记的 minor。M1、M2、M4 的修正已接通；按本轮范围不重复审查 M3 和 m1–m5。