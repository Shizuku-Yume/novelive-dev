# 04: 恢复进展、原地处理与历史失效

**Effort:** continue-work
**Blocked by:** None
**Covers:** W4
**Files:** packages/ui/src/{features/{sessions,studio,queue,alerts,settings,review}/**,format/**,kit/chat/**,locales/*/{sessions,studio,queue,alerts,settings,review,format,kit}.json}，tests/e2e-v8/{g4-decisions,g4-queue,sessions,continue-ui*}.spec.ts，tests/unit/{ui-format,v8/f23-items,v8/k8-alerts}.test.ts
**Read first:** .workflow/specs/continue-work.md、.workflow/standards.md、DESIGN.md
**Check:** `NL_REPLAY=strict pnpm exec vitest run tests/unit/ui-format.test.ts tests/unit/v8/f23-items.test.ts tests/unit/v8/k8-alerts.test.ts` → 既有相关用例与本项恢复行为通过（on base: passes，14 文件合跑 199 项；新增故障由 W4 在集成时另验）
**Base commit:** ae489cfbed5176a666772436a4531adf90c28e7d

- [x] 按规格已定字段消费 01/02 的 delta、diagnostic、requestKind（接口由其提交，禁止改 creator 包）。自动恢复只有轻进度，清失败暂态，不覆盖草稿；成功折叠，最终失败才出一张可处理卡。含已保存的真实范围，详情不露内部标识/原始载荷。
- [x] 同一事项会话原地继续或就地选可用模型后继续，明确配置错误直达相应供应商或权限；对审核给调整入口，区分换模型、设置与重试。禁止泛跳设置、仅核对无操作、重试尾轮术语、假查询、失效按钮和重复卡。制作与手聊分流。旧请求深链、停止、普通确认、重试和重做语义正确。
- [x] 制作台、队列、通知联动，错误和正常审核分开，不把恢复失败一概报成复审原因。按 DESIGN.md 四语及控件，补 Electron 案例。不得另定义 IPC 或用 as any 绕过。

## Progress

- 原先混用手聊尾轮和制作重跑。现在按当前事项继续，或更换可用模型后接续；旧错误只供回看。
- Check after: 68 项通过；实机与定向检查见 `.workflow/evidence/continue-work/checks.txt`（unit、queue、workflow、usage）。
- Review: pass (base ae489cfbed5176a666772436a4531adf90c28e7d, reviewer oracle)
