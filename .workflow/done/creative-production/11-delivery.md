# 11: 有限演出与局部检查

**Effort:** creative-production
**Blocked by:** None
**Covers:** W2
**Read first:** .workflow/specs/creative-production.md
**Check:** `pnpm test tests/unit/v8/staging.test.ts` → 专项通过 (on base: passes，见 .workflow/evidence/creative-production/base.log)
**Base commit:** 20f4fe9dd0ab7d1b4614698dff9b278092d7f3b7
- [x] 把首句前的开场和具名调度作为同一段原生指令序列，匹配后原位保留，新增才插入。自动演出用新样本复测，未胜动作仅用于明确要求。

## Progress

- 取代 02: 有限演出与局部检查。首句与开场共用一个节拍时，后加的停顿会把指令拆成两组。改按交付顺序整体对齐后再处理单句；自动制作仅在新样本复测通过时开放单拍聚焦。
- Check before: 对应专题已通过，见 `.workflow/evidence/creative-production/joined.log`。
- Check after: `pnpm test tests/unit/v8/staging.test.ts` 通过（.workflow/evidence/creative-production/final-unit.log，33 个文件 433 项）。旧场停顿 1 胜 1 负 2 平；取景 2 胜 1 负 1 平，排除跨拍遮挡物件。另冻结 8 场，单拍聚焦 2 胜 1 负 5 平，两处静戏均未触发。自动仅允许单拍，人工仍能指定其他动作。两次真实文字工具调用均被原生工具正确展开和收回。见 evaluation.json、hold.log、holdout/pair-*.png、live-director/metrics.json、motion.log。
- Review: pass (base 20f4fe9dd0ab7d1b4614698dff9b278092d7f3b7, reviewer oracle)
