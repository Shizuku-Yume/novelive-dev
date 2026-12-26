# 02: 多图候选和补发边界

**Effort:** agent-efficiency
**Blocked by:** None
**Covers:** W2
**Read first:** .workflow/specs/agent-efficiency.md
**Check:** `pnpm test tests/unit/v8/f22-paint.test.ts` → 专项通过 (on base: passes，见 .workflow/evidence/agent-efficiency/base.log)

- [ ] 同次多图只使用第一项。保留每份可用结果，核对用量、拒绝、未知与已返图恢复。
