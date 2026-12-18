# 01: 图片成果先登记、不删除、任意候选可采用

**Effort:** visible-results
**Task type:** feature
**Read first:** .workflow/specs/visible-results.md、.workflow/standards.md
**Blocked by:** None
**Files:** packages/creator/src/crew/tools/art/, packages/creator/src/domain/assets/, packages/creator/src/domain/decisions/write.ts, packages/creator/src/models/image/render.ts, packages/creator/src/crew/workflow/asset-pool/executor.ts, packages/creator/src/crew/workflow/steps/check.ts, packages/creator/src/crew/workflow/steps/paint.ts, packages/creator/src/app/handlers/bible-assets.ts, packages/creator/src/app/handlers/assets.ts, docs/visuals.md, tests/unit/
**Check:** `NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/{f2-queue,k6-attempts,f22-paint,k7-styles}.test.ts tests/unit/m0-image.test.ts` 通过，另含本任务新增的 W1/W2 回放
**Base commit:** <commit-sha>

- [ ] 规格「图片」1–7：技术检查前登记候选，不过即 rejected 并写原因；采用/放弃/门禁退回不删候选文件；任意文件仍在的候选可采用；候选查询返回全部状态；asset_preview、监修退回卡、失败事项卡带 candidateIds；否定句剥离后照常出图并在结果里写明；参考图截断写明。
- [ ] 主视觉审核也受 chapter_inspect 开关控制（check.ts 已用 isStepEnabled，核对一致）。

## Progress
