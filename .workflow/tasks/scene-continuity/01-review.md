# 01: 同场相邻画面检查

**Effort:** scene-continuity
**Blocked by:** None
**Covers:** W1
**Files:** packages/creator/src/crew/tools/art/, packages/ui/src/features/script/
**Read first:** .workflow/specs/scene-continuity.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/screening.test.ts` → 专项通过 (on base: passes)
**Base commit:** 7a3750812a287e01ed69528828051a74053ebf8d
**Status:** active

- [ ] 以《二十年后》叼烟前后、握手前后和《孔乙己》长衫与夹袄变化为真实输入，能在现有桌面检查中复看问题边界并收到明确可执行判断。安静段、合理切换不误判。
- [ ] 区分本地可见变换、人工确认和可选模型结论。用冻结真实片段及负对照核实。

## Progress

- Check before: 7a3750812，`.workflow/evidence/next/continuity-base.log`。
