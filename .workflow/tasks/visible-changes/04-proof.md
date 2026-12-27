# 04: 六组真实片段离线复核后验证画面

**Effort:** visible-changes
**Blocked by:** 01, 02, 03
**Covers:** W4
**Files:** tests/unit/v8/, tests/e2e-v8/
**Read first:** .workflow/specs/visible-changes.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/screening.test.ts tests/unit/v8/k7-writer.test.ts` → 专项通过 (on base: passes)

- [ ] 从已导出的原版选门链、红日、粉板、雪茄和两场安静戏，逐段对比实际舞台状态；正常编剧至成片检查真实走通。
- [ ] 逐章记录新增图、局部修改及理由，目标每章新增不超过三张。安静场不凭空安排动作。先离线回放，无关键退步才实画验证。

## Progress

- Check before: 102536b8d9，`.workflow/evidence/unattended/state-base.log`。
