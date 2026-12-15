# 64: 35、37 暴露的契约缺口：草稿结构化字段、卷内图修订、标记提案入口

**Effort:** v8-rebuild
**Blocked by:** 35, 37
**Covers:** W2, W3
**Files:** `packages/creator/src/contract/{drafts,editor}.ts`、`packages/creator/src/domain/{drafts,decisions,impact,assets,rework,script}/**`、`packages/creator/src/editor/**`、`packages/creator/src/app/handlers/{drafts,editor}.ts`、相关 `tests/unit/v8/*.test.ts`；界面改动只限 `packages/ui/src/features/{review,script}/**` 中消费这些契约的地方，以及 `tests/e2e-v8/{review,assets,script-source}.spec.ts`
**Read first:** `.workflow/evidence/v8-rebuild/35/acceptance-map.md`、`.workflow/evidence/v8-rebuild/37/acceptance-map.md`（R619 一节）；`.workflow/specs/v8-rebuild.md`「5」「6」
**Base commit:** 9d129879b18faa6b7e1148902b7463ba22214d5e
**Status:** active

- [ ] 草稿结构化字段：插图草稿的每张图带 `category`、`note`；画风和造型草稿带 `notes`、`tags`、`extra`。界面不再把 JSON 塞进 `text` 字段，也不再从中读 JSON（`features/review/Illustrations.tsx`、`Visual.tsx`）
- [ ] `editor.imageRevision` / `editor.regenerateImage` 能识别卷内（volume 注册表）的背景和角色图；目前 `editor/revisions/index.ts` 的 `imageState` 只查系列注册表，双卷作品会报「找不到这张图」
- [ ] 标记提案有公开的生成入口：剧本里的标记能生成提案，提案走已有的决策和应用通道；37 的标记界面接上这个入口
- [ ] 插图口头批准：`domain/decisions/oral.ts` 与 `validate.ts` 支持对 `screen_illustrations` 事项在原会话口头「确认」，沿用当前插图草稿或默认待选完成逐图选择并关单（修复 35b 暴露的口头确认后事项仍 open）
- [ ] 造型回看范围重画版本顺序：`domain/assets/store.ts` 与 `domain/impact/index.ts` 在接受新基准图并标记派生表情过期、递增版本之后再冻结重画批次的依据版本，不再出现「同次写入把子图版本从 2 升到 3 导致刚入队批次立即 stale」
- [ ] 测试：creator 侧对以上五项各有回放断言；界面侧补 37 的图片待选（卷内图）和标记提案的 E2E 断言，并把 35b 里两条记录现状失败的负向断言改为正向验收

## Check

1. `NL_REPLAY=strict pnpm check && pnpm build && pnpm check:boundaries` → 退出 0；新增的 creator 断言在基线上失败，修复后通过
2. `<headless> pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/review.spec.ts tests/e2e-v8/assets.spec.ts tests/e2e-v8/script-source.spec.ts tests/e2e-v8/script.spec.ts` → 全绿
3. `rg -n "JSON\.(parse|stringify)" packages/ui/src/features/review` → 只剩与草稿字段无关的用法（逐条说明）
