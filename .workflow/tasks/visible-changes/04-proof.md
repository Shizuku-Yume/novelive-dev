# 04: 对照真实状态和说话人片段，再验证成片

**Effort:** visible-changes
**Blocked by:** 01, 02, 03, 05
**Covers:** W4
**Files:** tests/unit/v8/, tests/e2e-v8/
**Read first:** .workflow/specs/visible-changes.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/screening.test.ts tests/unit/v8/k7-writer.test.ts` → 专项通过 (on base: passes)
**Base commit:** 41255c58025b2b08195b493739d97d6f79c58ac5
**Status:** active

- [ ] 从已导出的原版选门链、红日、粉板、雪茄和两场安静戏，逐段对比实际舞台状态；正常编剧至成片检查真实走通。
- [ ] 逐章记录新增图、局部修改及理由，目标每章新增不超过三张。安静场不凭空安排动作。先离线回放，无关键退步才实画验证。
- [ ] 同轮核对 05 的三个登场或说话片段、两个画外反例，独立读者在不提示答案时能说清谁来了、谁在说。对照《封神》326 句，不能靠删掉承担关键信息的一拍图省钱。记录原位、误报、画面改动和新增图数，状态与归属分开计。

## Progress

- Check before: 102536b8d9，`.workflow/evidence/unattended/state-base.log`。
