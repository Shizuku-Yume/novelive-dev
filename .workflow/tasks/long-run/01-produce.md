# 01: 真实长篇连续生产

**Effort:** long-run
**Blocked by:** None
**Task type:** spike
**Covers:** W1
**Files:** packages/creator/src/crew/workflow/
**Read first:** .workflow/specs/long-run.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/k7-workflow.test.ts` → 专项通过 (on base: passes)
**Base commit:** 2a3b3aaa20f19cd54e60c3404b1bcf166ddf8ddf
**Status:** active

- [ ] 新工程一次导入，连续制作八至十个自然章。记录每章成功状态和未完原因，核对请求与预算；触顶停止出图，不用假图。
- [ ] 保留可复查的正式发布、重启和末章播放记录，缺测明确标出。

## Progress

- Check before: 2e70c274f，`.workflow/evidence/acting/next-base.log`。
