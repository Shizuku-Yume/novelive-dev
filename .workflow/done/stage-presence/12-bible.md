# 12: 设定集首用与大角色表

**Effort:** stage-presence
**Blocked by:** None
**Covers:** W5
**Files:** packages/ui/src/features/bible/, tests/e2e-v8/bible.spec.ts
**Read first:** .workflow/specs/stage-presence.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/k3-source.test.ts` → 专项通过 (on base: passes，4 项)
**Base commit:** 2c672398d2e8db0293e7b4f031adc4fd8a4351b0

- [x] 从原文定位人物、查看造型和证据、修改和返回，走空态与大角色表。先留图交独立设计审查，再修优先级最高的真实阻碍。
- [x] 验证切换人物不串选区，返回保留位置，键盘可达及窄屏不遮挡，记录改前后路径。

## Progress

- Check before: eba0dfa8，`.workflow/evidence/stage-presence/baseline.json`。实际入口、复测和审查证据按任务编号存到该目录；如中断，记录最后成功步骤和已发送的外部请求。
- Check after: `pnpm test tests/unit/v8/k3-source.test.ts` 通过。原文专项 4 项，R611–613 与长角色表真实路径均通过。返回时重读档案并保留焦点，见 daily-e2e.log、daily-shots/bible-access-*。
- Review: pass (base 2c672398d2e8db0293e7b4f031adc4fd8a4351b0, reviewer oracle)
