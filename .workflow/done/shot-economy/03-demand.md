# 03: 分镜改动后只绘制当前仍需要的图

**Effort:** shot-economy
**Blocked by:** None
**Task type:** bugfix
**Covers:** W3
**Files:** packages/creator/src/crew/workflow/steps/helpers.ts, tests/unit/v8/
**Read first:** .workflow/specs/shot-economy.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/{assets-formal,pose,sample,w2-real-contract}.test.ts` → 专项通过 (on base: passes)
**Base commit:** b83399c0c3f1665293514bb16e3d728d6fa521d5

- [x] 剧本在登记后改过，继续制作不再为失去引用的旧分镜出图，不删除资产和历史。换装、表情、变体、跨章和主动作出的重画要求仍可绘制。
- [x] 经真实改稿与任务收集回放证明：未引用图未发，依赖仍在；核验整章无多余委托。

## Progress

- Check before: b83399c0c，`.workflow/evidence/unattended/demand-base.log`，59 项通过。动作原稿改编回放仍选中 12 项未引用的旧图，因为按登记时所属章节选图，不按当前画面需要。
- Check after: 八份工作流测试 108 项通过。实际复制十场剧本改稿并重收任务，待画明细完整，多余任务从 12 到 0，见 `.workflow/evidence/unattended/{approvals-fixed.log,demand-fixed.log,cutover/run-YFveLy/report.json}`。
- Review: pass (base b83399c0c, reviewer oracle)
