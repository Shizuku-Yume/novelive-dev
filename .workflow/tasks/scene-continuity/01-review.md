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

- 未验收草稿留在 `../Novelive-worktrees/next-CrowdState`，没有改主分支。恢复时先对照最新 `screening-frames.ts` 的静音采图逻辑，核对 `screening-prompt.ts` 与相邻状态证据，再用 `.workflow/evidence/acting/releases/release/` 两书和 `acting/eye/` 实拍做三类盲检和安静对照。不要自动上传；先查 `next/relay/P/review.sqlite` 是否有已发请求。01 未验证前不做 02。

- Check before: 7a3750812，`.workflow/evidence/next/continuity-base.log`。
