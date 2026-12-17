# 03: 只恢复失败的绘图、下载、后处理或验收

**Effort:** continue-work
**Blocked by:** None
**Covers:** W3
**Files:** packages/creator/src/{models/image/**,style-library/**,app/host/crew-bridge.ts,crew/tools/art/**,crew/workflow/{asset-pool/**,rework/**,steps/paint.ts,steps/inspect.ts},domain/assets/**}，packages/ui/src/features/{assets,styles,rework}/**，packages/ui/src/locales/*/{assets,styles,rework}.json，tests/unit/{image-error-retry,v8/f22-paint,v8/continue-image*}.test.ts、tests/e2e-v8/{assets,styles}.spec.ts
**Read first:** .workflow/specs/continue-work.md、.workflow/standards.md、DESIGN.md
**Check:** `NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/f22-paint.test.ts` → 既有相关用例与本项恢复行为通过（on base: passes，14 文件合跑 199 项；新增故障由 W3 在集成时另验）
**Base commit:** ae489cfbed5176a666772436a4531adf90c28e7d

- [x] 首章主视觉在 packages/creator/src/crew/workflow/steps/check.ts 的 executeFirstChapterVisualStep 优先恢复待验候选；其余函数由 02 负责。
- [x] 落实 W3：生成、下载、后处理、审图各自保留阶段成果，重开可续，审图异常或缺少结论重审同图，不走驳回重画；明确驳回才带意见返修。保留单图并行、基准依赖和明确审核决策。
- [x] 试画和画风库同样不盲重发已受理生成；只对明确可恢复的未受理临时故障按配置重试，接通真正生图失败重试数，和质量返修次数区分。无法查询不伪称可查。用请求次数证明下载失败、后处理失败、验收失败不重复生成；只重试失败的候选。

## Progress

- 区分明确要求返修与尚未完成验收的候选；下载与后处理沿用原图。
- Check after: 8 项通过；实机与定向检查见 `.workflow/evidence/continue-work/checks.txt`（unit、assets）。
- Review: pass (base ae489cfbed5176a666772436a4531adf90c28e7d, reviewer oracle)
