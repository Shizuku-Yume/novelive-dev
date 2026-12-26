# 26: 八窗复核导演首交与主动保留

**Effort:** stage-presence
**Blocked by:** 22, 23, 24, 25
**Covers:** W1, W2
**Files:** packages/creator/src/crew/tools/art/, tests/unit/v8/
**Read first:** .workflow/specs/stage-presence.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/stage-performance.test.ts` → 专项通过 (on base: passes)
**Base commit:** 5f769f6d2294e01892ad4ed6e2ff28354b7cf15d

- [x] 冻结八场不变。只用匿名的角色位置和原创对白核对真实首次选择，报告正确数；非交谈与有意背对保持原意，不把提案采用算作首次命中。
- [x] 验证入口、旧版兼容、重试和作用范围；不镜像、不新增未确认的付费请求。

## Progress

- Check before: 1046b68da，五个专项 67 项通过。见 `.workflow/evidence/stage-presence/new-base.log`。
- Check after: `pnpm test tests/unit/v8/stage-performance.test.ts` 通过。8 个匿名同构场次各 1 次真实首交，4/4 朝向建议命中、4/4 对照保留，均通过原生编译和重交；36,423 词元，不把保留算胜。见 live-director/metrics.json、followup-unit.log。
- Review: pass (base 5f769f6d2294e01892ad4ed6e2ff28354b7cf15d, reviewer oracle)
