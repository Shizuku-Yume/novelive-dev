# 02: 图停文不停，恢复不重复付费

**Effort:** image-quota
**Blocked by:** None
**Covers:** W2
**Files:** packages/creator/src/crew/workflow/, packages/creator/src/crew/tools/art/, packages/ui/src/features/studio/, tests/unit/v8/, tests/e2e-v8/
**Read first:** .workflow/specs/image-quota.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/k7-workflow.test.ts` → 专项通过 (on base: passes)
**Base commit:** cac289b43851e8ccd90aec7c8755d41a6c1fd1ff

- [x] 一章有图受阻时按已批准的原计划继续后续编剧、审稿和分镜。现有素材与本地交付可用，显示暂停原因及可信的恢复时间，允许从界面继续。
- [x] 本机回放单通道批量 429，验证后续章节文字与分镜、继续动作、无重复请求及普通限流对照。
- [x] 与 01 按已定的 imagePause、retryAt 和显式恢复接口并行开发，合并后用真实渲染路径验证，不能用模拟成功代替。

## Progress

- Check before: 7161ac96c，`.workflow/evidence/unattended/quota-base.log`。
- Check after: `pnpm test tests/unit/v8/k7-workflow.test.ts` 随八份回放共 108 项通过；真实渲染器依次出现 POST、GET、POST、GET，跨章未多生成同一张；章末确认仍停住。见 `.workflow/evidence/unattended/{approvals-fixed.log,continuation/review-fixes.log,receipt-final.log}`。
- Review: pass (base cac289b43, reviewer oracle)
