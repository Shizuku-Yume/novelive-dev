# 64: 35、37 暴露的契约缺口：草稿结构化字段、卷内图修订、标记提案入口

**Effort:** v8-rebuild
**Blocked by:** 35, 37
**Covers:** W2, W3
**Files:** `packages/creator/src/contract/{drafts,editor}.ts`、`packages/creator/src/domain/{drafts,decisions,impact,assets,rework,script}/**`、`packages/creator/src/editor/**`、`packages/creator/src/app/handlers/{drafts,editor}.ts`、相关 `tests/unit/v8/*.test.ts`；界面改动只限 `packages/ui/src/features/{review,script}/**` 中消费这些契约的地方，以及 `tests/e2e-v8/{review,assets,script-source}.spec.ts`
**Read first:** `.workflow/evidence/v8-rebuild/35/acceptance-map.md`、`.workflow/evidence/v8-rebuild/37/acceptance-map.md`（R619 一节）；`.workflow/specs/v8-rebuild.md`「5」「6」
**Base commit:** 9d129879b18faa6b7e1148902b7463ba22214d5e

- [x] 草稿结构化字段：插图草稿的每张图带 `category`、`note`；画风和造型草稿带 `notes`、`tags`、`extra`。界面不再把 JSON 塞进 `text` 字段，也不再从中读 JSON（`features/review/Illustrations.tsx`、`Visual.tsx`）
- [x] `editor.imageRevision` / `editor.regenerateImage` 能识别卷内（volume 注册表）的背景和角色图；目前 `editor/revisions/index.ts` 的 `imageState` 只查系列注册表，双卷作品会报「找不到这张图」
- [x] 标记提案有公开的生成入口：剧本里的标记能生成提案，提案走已有的决策和应用通道；37 的标记界面接上这个入口
- [x] 插图口头批准：`domain/decisions/oral.ts` 与 `validate.ts` 支持对 `screen_illustrations` 事项在原会话口头「确认」，沿用当前插图草稿或默认待选完成逐图选择并关单（修复 35b 暴露的口头确认后事项仍 open）
- [x] 造型回看范围重画版本顺序：`domain/assets/store.ts` 与 `domain/impact/index.ts` 在接受新基准图并标记派生表情过期、递增版本之后再冻结重画批次的依据版本，不再出现「同次写入把子图版本从 2 升到 3 导致刚入队批次立即 stale」
- [x] 测试：creator 侧对以上五项各有回放断言；界面侧补 37 的图片待选（卷内图）和标记提案的 E2E 断言，并把 35b 里两条记录现状失败的负向断言改为正向验收

## Check

1. `NL_REPLAY=strict pnpm check && pnpm build && pnpm check:boundaries` → 退出 0；新增的 creator 断言在基线上失败，修复后通过
2. `<headless> pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/review.spec.ts tests/e2e-v8/assets.spec.ts tests/e2e-v8/script-source.spec.ts tests/e2e-v8/script.spec.ts` → 全绿
3. `rg -n "JSON\.(parse|stringify)" packages/ui/src/features/review` → 只剩与草稿字段无关的用法（逐条说明）

## Progress

- 实现：本机 senior（`Contract64`，worktree `v8-64`），同时合入 dot4 的 `35b.patch`（`Outline`/`volumes.ts` 拆卷草稿预览与 5 组回读断言）。
- 阶段一 + 35b 补修：草稿结构化字段（插图 `category`/`note`，画风与造型 `notes`/`tags`/`extra`）、审阅 UI 清零 `JSON.parse/stringify`、共享资产解析器 `resolveWorkAsset`、`editor.proposeMarks` 与决策通道双向同步、`oral.ts` 接通 `screen_illustrations` 口头确认、`writeFormalAssetLocked` 先标过期升版本再触发 `onRecord` 入队重画；新增 `tests/unit/v8/k4-contract-gaps.test.ts`（6 条基线全败、修后全过）。
- 阶段二：37 `PendingImages`/`Script`/`Rows` 接上卷内图与 `editor.proposeMarks` 并补齐四语文案；`script-source.spec.ts` 补齐卷内图与标记提案 E2E；`review.spec.ts` 与 `assets.spec.ts` 将 35b 两条负向断言翻正为正向验收。
- Check after: 8886ff97a87c4791158d0dbf293c4edcdfdbfad6 — `NL_REPLAY=strict pnpm check && pnpm build && pnpm check:boundaries && stylelint` 退 0（vitest 1795/1795，`creator-subdomain-index` 37→36）；`rg "JSON\.(parse|stringify)" packages/ui/src/features/review` 为 0；真实 Electron 运行 `review`/`assets`/`script-source`/`script` 4 条 spec 11/11 全绿。
- Review: waived — 现任务代码审查改为验收对账，所有 6 条新单测均有修复前基线失败证明。
