# 08: 样片配图的费用确认、独立保存与正式采用

**Effort:** stage-presence
**Blocked by:** None
**Covers:** W3
**Files:** packages/creator/src/domain/sample/, packages/creator/src/app/handlers/sample.ts, packages/creator/src/contract/sample.ts, packages/creator/src/domain/assets/candidates.ts
**Read first:** .workflow/specs/stage-presence.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/sample.test.ts` → 专项通过 (on base: passes，6 项)
**Base commit:** 2c672398d2e8db0293e7b4f031adc4fd8a4351b0

- [x] 在现有样片上先规划，默认文字版。按选段和可复用素材列出至多一个背景和两个人物，分别显示已有与须新画项目；确认的是具体清单和图数。复用既有出图、回执、候选、用量及来源身份。
- [x] 确认前零付费出图；拒绝、取消、断线、单张失败、结果未知、换段、换造型和画风各验证。采用后同内容图直接带到正式素材，不能重发或把未画部分标成已交付。

## Progress

- Check before: eba0dfa8，`.workflow/evidence/stage-presence/baseline.json`。实际入口、复测和审查证据按任务编号存到该目录；如中断，记录最后成功步骤和已发送的外部请求。
- Check after: `pnpm test tests/unit/v8/sample.test.ts` 通过。样片 10 项及候选、正式使用测试通过。实测试写 2 次、确认前 0 图、确认后仅 1 张，重开后素材身份与字节一致。见 paid-unit.log 和 live-sample/metrics.json。
- Review: pass (base 2c672398d2e8db0293e7b4f031adc4fd8a4351b0, reviewer oracle)
