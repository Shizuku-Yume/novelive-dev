# 57: G1 第 2 轮遗留：导入正则转换移出 contract，Skeleton 与 Modal 的固定尺寸

**Effort:** v8-rebuild
**Blocked by:** 55, 56
**Covers:** W1, W3
**Delivers:** 修完 G1 第 2 轮仍未结的 B1、B5 两处遗留；所有者决定与 09 并行，由主会话在本机复查，不再走 oracle 第 3 轮
**Files:** `packages/creator/src/contract/config-replacements.ts`、`packages/creator/src/contract/index.ts`、`packages/creator/src/config/index.ts`、`packages/creator/src/infra/config/**`、`packages/ui/src/kit/feedback/{Skeleton,Modal}.*`、`packages/ui/src/hooks/useRegenerate.tsx`、`packages/ui/src/dev/KitCompositeViews.tsx`、`packages/ui/src/features/**` 中调用 `Skeleton` 尺寸或 `Modal` 数字宽度的文件（只改调用）、`scripts/check-ui-components.mjs`、`tests/unit/agent-crew-contract.test.ts`、`tests/unit/ui-control-kit.test.ts`、`tests/unit/ui-design-primitives.test.ts`、引用 `parseImportedRegexRules` 的单测（只改导入）
**Read first:** `.workflow/evidence/v8-rebuild/gates/G1-round2.md` 的「B1 遗留」「B5 遗留」；`.workflow/evidence/v8-rebuild/gates/G1.md` 的 B1、B5；`.workflow/specs/v8-rebuild.md`「一」229–230 行、「五」300、328–333 行
**Base commit:** d5e10e0901343f2428e581ab23890ecc7a464b7a
**Status:** active

- [ ] B1 遗留：`parseImportedRegexRules`（`contract/config-replacements.ts:121-218`）的外部格式识别、规则筛选与 `{{match}}` 改写搬到配置能力，`config/index.ts` 改从新位置取；contract 只留规则类型与校验器，`contract/index.ts` 不再导出转换函数，不留别名；导入语义不变，已有断言跟着搬
- [ ] B5 遗留一：`Skeleton` 的固定宽高经 Token 或语义尺寸，不再把调用方数字直接写进 DOM；`check-ui-components.mjs` 覆盖 `Skeleton` 的尺寸属性，用仓库原例（修复前 `features/library/Library.tsx:108` 的 `<Skeleton height={120} />`、`dev/KitCompositeViews.tsx:1001-1003`）在单测里断言能报出
- [ ] B5 遗留二：删除 `Modal` 的 `legacySizes` 与数字 `width` 入口，`hooks/useRegenerate.tsx:308,360,391` 等调用改用 `size`；门禁默认扫描范围包含 `packages/ui/src/hooks`

## Check

`NL_REPLAY=strict pnpm check && pnpm build && pnpm check:boundaries` → 退出 0；`rg -n "parseImportedRegexRules|\{\{match\}\}" packages/creator/src/contract` 无输出；`rg -n "legacySizes" packages/ui/src` 无输出；`node scripts/check-ui-components.mjs` 对还原的 `<Skeleton height={120} />` 写法报出违规（on base: fails：上面两条 `rg` 都有命中）
